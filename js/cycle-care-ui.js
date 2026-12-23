// Cycle care on screen (23 Dec 2026, fixes-mind-cycle.md §3, §11): Training's one card for a hard cycle day, and the glue
// that reads today's entry from the encrypted Cycle store. Rules: js/cycle-care.js. Nothing read here is written to S.
import * as CC from './cycle-care.js';
import * as CS from './cycle/status.js';
import { healthFlagsOf } from './health-profile.js';
import { fuelHeld, setFuelHold } from './nutrition-targets.js';
import { decideToday } from './brain-today.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X = null, answered = { day: null, skip: [] };
/** Scales the mood check-in need not ask again today, because she answered them in the Cycle log (memory only). */
export const answeredToday = (now = Date.now()) => (answered.day === localDay(now) ? answered.skip : []);
/** x: { S(): state, cycle(): Promise<js/cycle/ui.js>, flags(): cycle flags, deficit(): boolean, dayKey(t): 'YYYY-MM-DD' } */
export function initCycleCare(x) { X = x; }

const pad = n => String(n).padStart(2, '0');
function localDay(t) { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function loadAndEnergy(S, now) {
  const trainingDays = [...(S.sessions || []).filter(x => !x.demo).map(x => x.at), ...(S.runs || []).map(r => r.at || r.start).filter(Boolean)];
  return { load: CS.trainingLoad({ trainingDays, now }), energy: CS.energyAvailability({ food: S.food?.log || [], trainingDays, weightKg: +S.profile?.weightKg, bodyFat: +S.profile?.bodyFat || undefined, now }) };
}
// One offer a day (23 Dec 2026, acceptance journey 04): any choice she already answered on Home today counts as asked,
// and so does a choice Home is showing now (the check-in offer). Training's card then does not offer a second one.
const brainAnswered = (S, day) => Object.keys(S?.dayBrain?.offers?.[day] || {}).length > 0;
const brainAsking = (S, now) => { try { return decideToday({ ...S, dayBrain: S.dayBrain ? structuredClone(S.dayBrain) : undefined } /* a read: the brain's bookkeeping lands on this copy, never on her state */, { now }).cards.some(c => c.offer && c.id !== CC.BRAIN_OFFER_ID); } catch { return false; } };

/** Everything today's card needs, or null. Also refreshes the in-memory hook the Food screens read. */
export async function today(now = Date.now()) {
  if (!X) return null;
  const S = X.S(), f = X.flags?.() || {}, day = localDay(now);
  if (!f.cycleTracking) { CC.clearSnapshot(); return null; }
  let c = null; try { c = await (await X.cycle()).careToday(); } catch { c = null; }
  if (!c) { CC.clearSnapshot(); return null; }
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
  // The calorie hold follows the snapshot at once, so Home shows the held number after the quiet boot read without
  // Food or Training being opened (master brief 12 C, C08). Memory only: no cycle hold is written to app state.
  try { setFuelHold(CC.foodHook(S, now)?.holdDeficit === true); } catch { /* targets not ready */ }
  const offerAnswered = brainAnswered(S, day) || brainAsking(S, now) || c.done || CC.offerDoneToday(day);
  const card = CC.careCard({ energy: c.done ? null : c.energy, hard: c.done && !hard?.doctorNow ? null : hard, blood, fuel, doctorChecks: c.doctorChecks, brainAnswered: offerAnswered });
  return card ? { ...card, offer: card.offer && !!f.energyTraining } : null;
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

/** The card. One filled button; rest and keep have the same weight as each other. Detail sits behind a fold. */
export function cardHTML(c) {
  const btns = c.offer
    ? `<button type="button" class="cta small" data-energy="lighter">Lighter session</button>${c.rest ? '<button type="button" class="ghost small" data-energy="rest">Rest today</button>' : ''}<button type="button" class="ghost small" data-energy="keep">Keep the plan</button>`
    : c.ask ? [['low', 'Lower than usual'], ['usual', 'Usual'], ['high', 'Higher than usual']].map(([v, l]) => `<button type="button" class="ghost small" data-energy="energy" data-v="${v}">${l}</button>`).join('') : '';
  return `<span class="eyebrow">Today</span><b>${esc(c.title)}</b><p class="small" style="margin:0">${esc(c.text)}</p>
    ${c.doctor.map(d => `<p class="small" style="margin:0" data-care="doctor"><b>${esc(d)}</b></p>`).join('')}
    ${btns ? `<div class="row" style="gap:8px;flex-wrap:wrap">${btns}</div>` : ''}
    ${c.helps.length ? `<details class="small" id="careHelps"><summary>What can help</summary><ul style="margin:6px 0 0;padding-left:18px">${c.helps.map(h => `<li>${esc(h.text)}</li>`).join('')}</ul>${c.why ? `<p class="muted" style="margin:6px 0 0">${esc(c.why)} Comfort ideas, not medical advice.</p>` : ''}</details>` : ''}`;
}
