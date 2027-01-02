// Daily brain, step 3: ONE decision for today from every signal (js/brain-signals.js) and the rule table
// (js/brain-rules.js). (js/brain.js is the Brain games module; this file is the plan brain.)
//   decideToday()  today's changes: session intensity, volume, swap/rest, food emphasis, recovery targets. Each has a
//                  one-line "why" with the real numbers, the rule id, and an Undo.
//   Stability caps at most 2 plan changes a day; no flip-flopping a setting within 3 days (unless a safety rule fires);
//                  never raise intensity or volume on a day any safety or recovery rule fired; the coach's lock wins.
//   Cards          at most 3 a day in all (support, the plan card, the heads-up card, then low-priority tips).
//   planAdjust()   the plan change, in the shape js/personal.js combine() takes, so it goes through the same path as
//                  readiness, Ramadan and the cycle's lighter day (todayAdjust in js/app.js).
// State: S.dayBrain = { since, days: { key: { at, set, rules, undone, ill } }, planned: { key: {...} }, habits, coach,
//   outcomes (js/brain-outcomes.js: shadow scores of past changes, phone only),
//   bodyLoad (js/bodyload.js: { days: { key: { s, l, m } } }, the daily Body stress score, phone only) }.
// (S.brain belongs to the Brain games.) Runs fully on the phone: no AI or third-party calls, for anyone, including under-18s.
// Pure; tests/daybrain.test.mjs.
import { nameFoods } from './food-names.js'; // foods this member may have (1 Jan 2027)
import { phoneFlagsOf } from './health-profile.js';
import { gather, prefsOf } from './brain-signals.js';
import { RULES, RULE, SETTINGS, RANK, CAP, TIER, test, applies } from './brain-rules.js';
import { findPatterns, forecast, dayTable, SUPPORT_TEXT, SUPPORT_TEXT_RUN } from './brain-patterns.js';
import { addDays } from './health.js';
import * as BO from './brain-outcomes.js';
import * as BL from './bodyload.js';
import { EARLY, earlyFor } from './early-signal.js';
import { launchFlag } from './launch-flags.js';
import { forCoach } from './decision.js';
import { todayKey } from './opportunity.js';
import { activityGate } from './activity-gate.js';
import { approvedFeature, approvedLines } from './report-share.js';

const DAY = 864e5;
export function state(S, now = Date.now()) {
  const b = (S.dayBrain ||= {});
  b.since ||= now; b.days ||= {}; b.planned ||= {}; b.habits ||= {}; b.offers ||= {};
  return b;
}
const cap1 = t => (t ? t[0].toUpperCase() + t.slice(1) : t);
const whyOf = (r, sig) => cap1([...new Set((r.why || []).map(k => sig[k]?.say).filter(Boolean))].join(' and '));
const dir = (setting, value) => RANK[setting]?.[value] ?? 0;

/** Did this setting go the opposite way in the last 3 days (and wasn't undone)? */
export function flipped(st, setting, value, day) {
  const d = dir(setting, value); if (!d) return false;
  for (let i = 1; i <= CAP.noFlipDays; i++) {
    const p = st.days[addDays(day, -i)]; const v = p?.set?.[setting];
    if (v && !p.undone?.[setting] && dir(setting, v) * d < 0) return true;
  }
  return false;
}

/** Caffeine: measured sleep on late-coffee days vs cut-off days (habit ticks). True when it makes no real difference. */
export function caffeineMeasured(S, now = Date.now()) {
  const h = S.dayBrain?.habits || {}, T = dayTable(S, now, 120), late = [], kept = [];
  for (const [k, v] of Object.entries(h)) { if (v?.caffeine == null) continue; const s = T[addDays(k, 1)]?.sleepH; if (s != null) (v.caffeine ? kept : late).push(s); }
  if (late.length < 4 || kept.length < 4) return false;
  const m = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.abs(m(kept) - m(late)) < 0.25;
}

/** Why a coach "harder" was not applied: the most important flag that fired, in plain words. */
const FLAG_WORDS = { recovery: 'recovery signs today', load: 'a jump in training load', nutrition: 'low energy intake this week', heat: 'extreme heat today', bloods: 'a blood result to check with a doctor', cycle: 'pregnancy', rehab: 'rehab in progress', mind: 'a very stressful day', habits: 'travel or a shifted body clock', ramadan: 'fasting today' };
export function flagReason(fired) {
  const flags = fired.filter(r => r.tier <= TIER.recovery).sort((a, b) => a.tier - b.tier);
  if (flags.some(r => r.ill)) return 'illness signs today';
  return FLAG_WORDS[flags[0]?.area] || 'a safety or recovery flag today';
}
const KIND_ORDER = ['support', 'plan', 'forecast', 'doctor', 'mind', 'habit', 'pattern', 'skin', 'test', 'tip'];
/**
 * Today's decision. opts: { now, bloods, cycle, dna, wristTemp, tempC } (adapter results, already resolved).
 * @returns { day, changes, rejected, fired, cards, explain, locked, coach, signals, ctx, plannedNext }
 */
// A fluid limit the person entered, or a declared kidney or heart condition (or blood-pressure medicine): heat never
// asks them to drink more; it points to their own limit (QK intelligence brief I04: preserve fluid restrictions).
function fluidText(S, setting, value) {
  if (setting === 'food' && value === 'vitamin-d') { const l = nameFoods(S, [['eggs', 'egg'], ['oily fish', 'fish']], 'and'); return l ? `Vitamin D foods: ${l}, plus some daylight` : 'Some daylight today, for vitamin D'; }
  if (setting === 'food' && value === 'b12') { const l = nameFoods(S, [['eggs', 'egg'], ['dairy', 'dairy'], ['meat', 'meat'], ['fish', 'fish']]); return l ? `B12 foods: ${l}` : 'Foods with added vitamin B12 that suit you'; }
  if (setting !== 'recovery' || value !== 'fluids') return null;
  const p = S?.profile || {}, f = phoneFlagsOf(S); // the one shared reader (js/health-profile.js, 23 Dec 2026)
  if (p.fluidLimit || f.has('bpMeds') || f.has('bp') || f.has('kidney') || f.has('heart')) return 'Keep to the fluid amount your doctor gave you, even in the heat. Train in the cooler part of the day instead';
  return null;
}
export function decideToday(S, opts = {}) {
  const now = opts.now ?? Date.now(), st = state(S, now);
  const g = gather(S, { ...opts, now, history: st.days }), day = g.day, sig = { ...g.signals }, ctx = { ...g.ctx };
  const pl = st.planned[day];
  if (CYCLE_AUTO_LIGHTER && pl && !pl.undone && pl.rule === 'cycle.pattern-planned') sig.planned = { key: 'planned', value: true, at: day, source: 'your patterns', say: 'a day you usually find harder', private: true };
  ctx.caffeineMeasured = caffeineMeasured(S, now);
  // Body stress (js/bodyload.js): a summary of today's body signs against her own normal. Exposed as ctx.bodyLoad and as
  // one signal the rule table can read; it never feeds back into the HRV, heart-rate or sleep rules.
  const bl = BL.scoreOf({ signals: sig, ctx, S, today: day }), blRun = BL.highRun(st.bodyLoad?.days, day, bl);
  ctx.bodyLoad = bl.status === 'ok' ? { score: bl.score, level: bl.level, mode: bl.mode, run: blRun.run } : null;
  if (bl.status === 'ok') sig.bodyLoad = { key: 'bodyLoad', area: 'recovery', label: `${BL.NAME} (0 to 100)`, value: bl.score, unit: '/100', level: bl.level, run: blRun.run, at: day, source: bl.mode === 'checkin' ? 'your check-in' : 'your watch', say: blRun.run ? BL.runSay(blRun) : `${BL.NAME.toLowerCase()} ${bl.level} (${bl.score} of 100)` };
  const lock = st.coach?.locks?.[day] || null;
  // Patterns and the heads-up are worked out first, so a plan for today can take part in today's rules (review 12-12, year replay).
  let pats = null, fc = null;
  try { pats = findPatterns(S, { now, cycle: ctx.natural ? opts.cycle : null, food: opts.food }); fc = forecast(S, pats, { now, cycle: ctx.natural ? opts.cycle : null }); } catch { pats = null; }
  if (CYCLE_AUTO_LIGHTER && fc?.plan?.day === day && !pl) sig.planned = { key: 'planned', value: true, at: day, source: 'your patterns', say: 'a day you usually find harder', private: true };
  let fired = RULES.filter(r => applies(r, ctx, sig) && test(r.when, sig, ctx));
  // Held back for her confirmation: a lighter or shorter session whose only evidence is her own check-in.
  const heldSelf = [];
  for (const r of fired) if (r.tier === TIER.recovery && !r.card?.offer && selfReported(r, sig)) for (const [setting, value] of Object.entries(r.set || {})) if (WORKOUT_SETTINGS.has(setting) && dir(setting, value) < 0) heldSelf.push({ setting, value, rule: r.id, tier: r.tier, why: whyOf(r, sig) });
  if (heldSelf.length) { sig.checkinOffer = { key: 'checkinOffer', area: 'recovery', label: 'Your check-in today', value: true, unit: '', at: day, source: 'your check-in', say: heldSelf[0].why || 'your check-in answers' }; fired = [...fired, RULE['recovery.checkin-offer']].filter(Boolean); }
  const isHeld = (r, setting) => heldSelf.some(h => h.rule === r.id && h.setting === setting);
  const flagDay = fired.some(r => r.tier <= TIER.recovery);
  const decided = {}, rejected = [];
  for (const r of [...fired].sort((a, b) => a.tier - b.tier)) {
    const stale = (r.why || []).some(k => sig[k]?.stale);
    for (const [setting, value] of Object.entries(r.set || {})) {
      const base = { setting, value, rule: r.id, tier: r.tier };
      if (isHeld(r, setting)) { rejected.push({ ...base, reason: 'needs-confirmation' }); continue; }
      // A coach lock keeps the plan as written, but never cancels a safety rule (illness, urgent bloods, heat):
      // a coach can make a day easier, not lift a hold (ChatGPT review 02B, 2026-12-12).
      if (lock && r.tier > TIER.safety) { rejected.push({ ...base, reason: 'coach-lock' }); continue; }
      if (stale) { rejected.push({ ...base, reason: 'stale' }); continue; }
      if (dir(setting, value) > 0 && flagDay) { rejected.push({ ...base, reason: 'no-increase' }); continue; }
      if (decided[setting]) { rejected.push({ ...base, reason: 'overruled', by: decided[setting].rule }); continue; }
      if (r.tier > TIER.safety && flipped(st, setting, value, day)) { rejected.push({ ...base, reason: 'no-flip' }); continue; }
      decided[setting] = { ...base, text: fluidText(S, setting, value) || SETTINGS[setting]?.[value]?.text || value, why: whyOf(r, sig), private: (r.why || []).some(k => sig[k]?.private) };
    }
  }
  let changes = Object.values(decided).sort((a, b) => a.tier - b.tier);
  for (const c of changes.slice(CAP.changesPerDay)) rejected.push({ ...c, reason: 'cap' });
  changes = changes.slice(0, CAP.changesPerDay);
  // The coach's override replaces the brain's changes (a lock simply keeps the plan as written). Safety and recovery
  // flags still cap intensity: a coach "harder" on a flag day becomes "kept as planned, not harder" [J].
  let coachNote = null;
  // Safety changes always stay; the coach's intensity applies only when it is at least as easy as safety's.
  const safe = changes.filter(c => c.tier <= TIER.safety);
  if (lock?.intensity && lock.intensity !== 'as-planned') {
    const coach = { setting: 'intensity', value: lock.intensity, rule: 'coach.override', tier: 0, text: SETTINGS.intensity[lock.intensity]?.text || lock.intensity, why: 'Your coach set today\'s session' };
    const safeInt = safe.find(c => c.setting === 'intensity');
    if (flagDay && dir('intensity', lock.intensity) > 0) {
      changes = safe;
      coachNote = `Not raised: ${flagReason(fired)}`;
      rejected.push({ setting: 'intensity', value: lock.intensity, rule: 'coach.override', tier: 0, reason: 'no-increase', note: coachNote });
    } else if (safeInt && dir('intensity', safeInt.value) < dir('intensity', lock.intensity)) {
      changes = safe;
      rejected.push({ ...coach, reason: 'overruled', by: safeInt.rule });
    } else changes = [...safe.filter(c => c.setting !== 'intensity'), coach];
  }
  const undone = st.days[day]?.undone || {};
  for (const c of changes) c.undone = c.tier > TIER.safety && !!undone[c.setting];
  // Her own "easier" tap on a private offer card (13 Dec 2026, recovery.md R1). Added after locks and caps: it is her
  // choice, never the brain's. A safety hold always wins (no easier session is added on a hold day), and a setting a
  // safety or recovery rule already made at least as easy is left alone.
  const holdNow = changes.some(c => c.tier <= TIER.safety && ['rest', 'rest-day'].includes(c.value));
  const chosen = st.offers[day] || {};
  for (const [id, choice] of Object.entries(chosen)) {
    // The check-in offer applies exactly what was held back today (the easiest value per setting), nothing more.
    const easier = id === 'recovery.checkin-offer' ? Object.fromEntries(heldSelf.slice().sort((a, b) => dir(b.setting, b.value) - dir(a.setting, a.value)).map(h => [h.setting, h.value])) : OFFER_EASIER[id];
    if (choice !== 'easier' || holdNow || !easier) continue;
    for (const [setting, value] of Object.entries(easier)) {
      const have = changes.find(c => c.setting === setting && !c.undone);
      if (have && ((have.tier <= TIER.safety && have.rule !== 'coach.override') || dir(setting, have.value) <= dir(setting, value))) continue;
      if (have) changes = changes.filter(c => c !== have);
      changes.push({ setting, value, rule: id, tier: RULE[id]?.tier ?? TIER.cycle, text: SETTINGS[setting][value].text, why: 'You chose an easier session for today', private: true, offer: id, undone: false });
    }
  }

  // The early signal (js/early-signal.js): worked out last, so it can only ever add an offer. Quiet while the illness rule
  // speaks, when today is already lighter, and for a few days after an answer.
  const EARLY_ID = 'recovery.early-signal', asked = st.earlyAsked;
  const rested = asked && asked < day && asked > addDays(day, -EARLY.quietDays);
  if (launchFlag('earlySignal') && !rested && !fired.some(r => r.ill) && !changes.some(c => !c.undone && c.offer !== EARLY_ID && dir(c.setting, c.value) < 0)) {
    const e = earlyFor(S, { sig, ctx, today: day });
    if (e.on) { sig.early = { key: 'early', area: 'recovery', label: 'Night signs off your normal', value: e.signs.length, unit: 'of 3', at: day, source: 'your watch', say: 'two nights running off your normal', private: true }; fired = [...fired, RULE[EARLY_ID]]; }
  }
  const earlyOn = fired.some(r => r.id === EARLY_ID);
  // One offer a day: it waits for the check-in's and the cycle's own offer, and the body stress offer waits for it.
  const earlyWaits = r => (r.id === EARLY_ID && (opts.cycle?.offerElsewhere === true || fired.some(x => x.id === 'recovery.checkin-offer') || Object.keys(chosen).some(k => k !== r.id))) || (r.id === 'recovery.body-stress-run' && earlyOn);

  // Cards: support first, the plan card, the heads-up, then the rules' own cards (doctor lines before tips). Max 3.
  const cards = [];
  if (sig.moodLow14) cards.push({ kind: 'support', id: 'mind.support', text: sig.moodLow14.by === 'run' ? SUPPORT_TEXT_RUN : SUPPORT_TEXT });
  if (changes.some(c => !c.undone) || lock) cards.push({ kind: 'plan', id: 'plan', ...(coachNote ? { note: `Your coach asked for a harder session. Kept as planned, not harder: ${flagReason(fired)}.` } : {}) });
  // Any sentence about today's plan is built from the FINAL changes (after locks, caps, undo and the coach), never from
  // what a rule hoped to do. Protected (safety rest) days show no optional heads-up at all.
  const hold = changes.some(c => c.tier <= TIER.safety && ['rest', 'rest-day'].includes(c.value));
  const fcText = fc && !hold ? forecastText(fc, day, changes) : null;
  if (fcText) cards.push({ kind: 'forecast', id: `forecast.${fc.kind}`, text: fcText });
  // 23 Dec 2026, one offer a day (js/cycle-care.js oneOffer): when Training's cycle card owns today's lighter-session
  // offer, or she already answered it there, the cramps offer card here stands down. opts.cycle.offerElsewhere is one
  // boolean set by the app's cycle provider; no cycle data.
  // 23 Dec 2026 (journey 04): it also stands down when the check-in offer is today's choice, or she answered any choice today.
  const elsewhere = r => r.id === 'cycle.period-cramps' && (opts.cycle?.offerElsewhere === true || earlyOn || fired.some(x => x.id === 'recovery.checkin-offer') || Object.keys(chosen).some(k => k !== r.id));
  // The diet-phase offer is the last in line: any other offer today, shown or answered, and it waits (one question a day).
  const trimWaits = r => r.id === 'trend.phase-trim' && (opts.cycle?.offerElsewhere === true || fired.some(x => x.id !== r.id && x.card?.offer) || Object.keys(chosen).some(k => k !== r.id));
  // 23 Dec 2026 (acceptance journey 04): while a restriction has exercise off (doctor, exertional symptoms, fever, an
  // unchecked rehab warning), no card offers a session, easier or otherwise.
  const gateOff = (() => { try { return (opts.gate || activityGate(S, { now })).exercise === false; } catch { return false; } })();
  const ruleCards = fired.filter(r => r.card && !(r.card.offer && (chosen[r.id] || hold || elsewhere(r) || trimWaits(r) || earlyWaits(r) || gateOff))).map(r => ({ ...r.card, id: r.id, tier: r.tier, dna: r.area === 'dna' }));
  for (const p of pats?.items || []) if (p.kind === 'skin') ruleCards.push({ kind: 'pattern', id: `pattern.${p.id}`, tier: TIER.low, text: `Pattern noticed: ${p.text.replace(/^./, c => c.toLowerCase())}` });
  ruleCards.sort((a, b) => a.tier - b.tier || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.dna - b.dna);
  for (const c of ruleCards) if (!cards.some(x => x.id === c.id) && !(hold && c.tier > TIER.recovery)) cards.push(c);
  // The day's one choice is never cut by the card limit: when tips fill the slots, it takes the last one (23 Dec 2026).
  let shown = cards.slice(0, CAP.cardsPerDay);
  { const ask = cards.find(c => c.offer); if (ask && !shown.includes(ask) && shown.length) shown = [...shown.slice(0, -1), ask]; }

  const doctor = ctx.meds.length && changes.some(c => ['intensity', 'volume', 'session'].includes(c.setting)) ? 'You told us about a medicine or condition: check training changes with your doctor.' : null;
  const used = new Set(fired.flatMap(r => r.why || []));
  const explain = {
    signals: Object.values(sig).filter(s => s.key !== 'mindSessions' || s.value).map(s => ({ key: s.key, label: s.label, value: s.value, unit: s.unit, normal: s.baseline?.mean ?? null, target: !!s.baseline?.target, say: s.say, used: used.has(s.key), stale: !!s.stale, at: s.at, source: s.source, private: !!s.private, weight: s.weight })),
    fired: fired.map(r => ({ id: r.id, tier: r.tier, won: changes.some(c => c.rule === r.id), why: whyOf(r, sig) })),
    rejected, ignored: g.ignored,
    dnaBeaten: !!(sig['dna.caffeine']?.value === 'slow' && ctx.caffeineMeasured),
  };
  const bodyLoad = { ...bl, run: blRun, reasons: BL.reasons(bl, { signals: sig, ctx, S, now, fired: fired.map(r => r.id) }) };
  return { day, bodyLoad, changes, rejected, fired: fired.map(r => r.id), cards: shown, allCards: cards, explain, locked: !!lock, coach: lock, coachNote, doctor, signals: sig, ctx, ill: fired.some(r => r.ill), hold, plannedNext: CYCLE_AUTO_LIGHTER && fc?.plan && fc.plan.day > day ? fc.plan : null, patterns: pats?.items || [] };
}

/**
 * QK, 12 Dec 2026: "only show the heads-up, don't lighten automatically". A personal "harder days" cycle pattern
 * gives the heads-up card only; it never lightens a day by itself (rule cycle.pattern-planned stays in the table,
 * unused). Set true to bring automatic lighter days back.
 */
// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
// QK, 22 Dec 2026 (one-phone brief §5: "never … force changes from cycle phase"): back to false, QK's own 12 Dec rule
// above. A "harder days" cycle pattern gives the heads-up card only; any easier session is her own tap on an offer.
export const CYCLE_AUTO_LIGHTER = false;
/**
 * Self-report alone never changes a session (22 Dec 2026, one-phone brief §5). True when every signal behind a rule is
 * the person's own check-in answer or one-tap estimate (no watch, ring, strap or lab). Then a lighter or shorter session
 * is OFFERED (rule recovery.checkin-offer), not applied. Illness, urgent bloods, rehab and every other safety or rehab
 * rule (tier below recovery) are never held back, and neither is advice that does not change the workout (sleep early).
 */
const SELF_SOURCES = new Set(['your check-in', 'your one-tap answer']);
export const selfReported = (rule, sig) => (rule.why || []).length > 0 && (rule.why || []).every(k => sig[k] && SELF_SOURCES.has(sig[k].source));
const WORKOUT_SETTINGS = new Set(['intensity', 'volume']);
/** What "Review an easier option" applies, per offer card: today only, the same lighter session the energy card uses. */
export const OFFER_EASIER = Object.freeze({ 'trend.phase-trim': Object.freeze({ volume: 'less' }), 'cycle.period-cramps': Object.freeze({ intensity: 'lighter', volume: 'less' }), 'recovery.body-stress-run': Object.freeze({ intensity: 'lighter' }), 'recovery.early-signal': Object.freeze({ intensity: 'lighter' }) });
/**
 * Her answer to an offer card: 'keep' | 'easier' | 'skip'. Stored for TODAY only (local day key), so it expires at local
 * midnight. Nothing changes without this tap. Keep and Skip just dismiss the card for today.
 */
export function chooseOffer(S, day, id, choice) {
  if (!['keep', 'easier', 'skip'].includes(choice) || !RULE[id]?.card?.offer) return false;
  const st = state(S);
  for (const k of Object.keys(st.offers)) if (k < day) delete st.offers[k];
  (st.offers[day] ||= {})[id] = choice;
  if (id === 'recovery.early-signal') st.earlyAsked = day;
  if (id === 'trend.phase-trim') { if (choice === 'keep') st.trimKept = day; else delete st.trimKept; }
  return true;
}
/** Undo an "easier" choice: today goes back to the written plan and the offer card shows again. */
export function undoOffer(S, day, id) {
  const st = state(S), o = st.offers[day];
  if (!o?.[id]) return false;
  if (id === 'recovery.early-signal') delete st.earlyAsked;
  delete o[id]; if (!Object.keys(o).length) delete st.offers[day];
  return true;
}
const LIGHTER = Object.freeze({ intensity: ['rest', 'lighter'], volume: ['less'], session: ['rest-day'] });
/** True when today's effective plan (changes that were not undone) carries less load than the written plan. */
export const effectivelyLighter = changes => changes.some(c => !c.undone && (LIGHTER[c.setting] || []).includes(c.value));
const WD_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The heads-up text, true to the final plan: "lightened today" only when today really is lighter. */
export function forecastText(fc, day, changes) {
  if (fc.kind !== 'cycle' || !fc.plan) return fc.text;
  const lead = 'Heads up: the next 3 days usually feel harder for you.';
  if (!CYCLE_AUTO_LIGHTER) return `${lead} Go by how you feel: you can choose a lighter session any day.`;
  if (fc.plan.day === day) return effectivelyLighter(changes) ? `${lead} We've lightened today.` : `${lead} Today's plan is unchanged, so go by how you feel.`;
  return `${lead} We've planned a lighter ${WD_NAMES[new Date(`${fc.plan.day}T12:00:00`).getDay()]}.`;
}

/** Save today's decision (what the flip-flop rule reads tomorrow) and any planned lighter day. */
export function applyToday(S, d, now = Date.now()) {
  const st = state(S, now), prev = st.days[d.day] || {};
  const own = d.changes.filter(c => !c.offer); // her own offer tap is not the brain's setting (the no-flip rule reads these)
  st.days[d.day] = { at: now, set: Object.fromEntries(own.map(c => [c.setting, c.value])), rules: Object.fromEntries(own.map(c => [c.setting, c.rule])), undone: prev.undone || {}, ...(d.ill ? { ill: true } : {}) };
  st.sync = forSync(S, d);
  // Body stress history (phone only): what the 3-of-5 rule reads tomorrow, and a record for the outcome loop.
  if (d.bodyLoad) BL.remember(S, d.bodyLoad, d.day);
  // Shadow outcome loop (14 Dec 2026 5/5 work, brain): write today's changes down and score earlier ones. Private to the
  // phone (never in st.sync or brainForSync), and nothing in decideToday() reads it.
  try { BO.record(S, d, now); BO.score(S, now); } catch (e) { /* never block the plan */ }
  if (d.plannedNext && d.plannedNext.day > d.day && !st.planned[d.plannedNext.day]) st.planned[d.plannedNext.day] = { ...d.plannedNext, at: now };
  const cut = addDays(d.day, -21);
  for (const k of Object.keys(st.days)) if (k < cut) delete st.days[k];
  for (const k of Object.keys(st.planned)) if (k < cut) delete st.planned[k];
  return st.days[d.day];
}
/** Undo one change for today. A planned lighter day undone is also forgotten. */
export function undo(S, day, setting) {
  const st = state(S), d = (st.days[day] ||= { set: {}, rules: {}, undone: {} });
  if (RULE[d.rules?.[setting]]?.tier <= TIER.safety) return false; // safety changes have no Undo (review 02B)
  (d.undone ||= {})[setting] = true;
  if (d.rules?.[setting]?.includes('planned') && st.planned[day]) st.planned[day].undone = true;
}
/** The plan change for todayAdjust() (js/personal.js combine shape), or null. */
export function planAdjust(d) {
  const live = (d?.changes || []).filter(c => !c.undone).map(c => ({ c, s: SETTINGS[c.setting]?.[c.value] || {} })).filter(x => x.s.load || x.s.setDelta);
  // 23 Dec 2026 (audit §6): a fired rule marked blocksIncrease (pregnancy, a rehab programme, illness, urgent bloods,
  // low energy intake, extreme heat) holds the plan even when it changes nothing itself: no added set from anywhere.
  // No note, so a private reason is never shown; the plan simply does not grow today.
  const noIncrease = (d?.fired || []).some(id => RULE[id]?.blocksIncrease);
  if (!live.length) return noIncrease ? { level: 'normal', load: 1, setDelta: 0, noIncrease: true } : null;
  const ds = live.map(x => x.s.setDelta || 0), setDelta = ds.some(v => v < 0) ? Math.min(...ds) : Math.max(...ds);
  // A safety rest (illness, urgent bloods) is a hold: no loaded session today, on every screen (review 02B).
  const hold = live.some(x => x.c.tier <= TIER.safety && (x.c.value === 'rest' || x.c.value === 'rest-day'));
  return { level: live.some(x => (x.s.load || 1) < 0.95) ? 'rest' : 'easy', load: Math.min(...live.map(x => x.s.load || 1)), setDelta: noIncrease ? Math.min(0, setDelta) : setDelta, ...(noIncrease ? { noIncrease: true } : {}), ...(hold ? { hold: true } : {}), note: hold ? 'Rest today: no weights. A walk or gentle mobility is plenty.' : `Today's plan was adjusted: ${live.map(x => x.c.text.split(':')[0].toLowerCase()).join(', ')}.` };
}

/* ---------- Coach ---------- */
/** What the coach dashboard sees: an explicit allowlist (ChatGPT review 02A, 2026-12-12). A change driven by a private
 * signal (cycle, pregnancy) shows only that the session was lighter: no rule id, no food or recovery tip that could reveal
 * the reason, no cycle or pregnancy flag, and a generic note. Safety still applies on the phone. */
// 'mind' added 12 Dec (coach privacy check): low mood and very high stress are private unless the client shares them
// (js/dash.js careSummary, profile.shareMoodLow); the coach sees only that the session was lighter.
// 'bloods', 'dna', 'skin' and 'hair' added 13 Dec 2026 (review, coach.md/clinical.md disclosure): privacy.html already says a
// coach never sees these; the urgent-glucose fixture still sent safety.urgent-bloods. The coach sees the rest, not the reason.
const COACH_PRIVATE_AREAS = new Set(['cycle', 'mind', 'bloods', 'dna', 'skin', 'hair']);
const isPrivateRule = (id, d) => { const r = RULE[id]; return !!r && (COACH_PRIVATE_AREAS.has(r.area) || (r.why || []).some(k => d.signals?.[k]?.private)); };
export function forSync(S, d) {
  if (!d) return null;
  const priv = d.changes.some(c => c.private || isPrivateRule(c.rule, d)) || d.fired.some(id => isPrivateRule(id, d));
  const note = d.coachNote && priv ? 'Not raised: a safety or recovery flag today' : d.coachNote;
  // An offer she answered on her phone (cycle) never goes to the coach at all, not even as "lighter".
  const changes = d.changes.filter(c => !c.offer).filter(c => !((c.private || isPrivateRule(c.rule, d)) && !['intensity', 'volume', 'session'].includes(c.setting)))
    .map(c => { const p = c.private || isPrivateRule(c.rule, d); return { setting: c.setting, value: c.value, text: c.text, rule: p ? 'private' : c.rule, undone: !!c.undone, why: p ? 'A private signal on their phone' : c.why }; });
  // Body stress: the coach gets ONE word (low / moderate / high). Never the number, its parts, the reasons (which can
  // name cycle phase) or whether it came from the watch or the check-in (js/bodyload.js coachLevel).
  const bodyStress = BL.coachLevel(d.bodyLoad);
  return { day: d.day, locked: d.locked, ...(note ? { coachNote: note } : {}), ...(bodyStress ? { bodyStress } : {}), changes,
    flags: d.explain.fired.filter(f => f.tier <= TIER.recovery && !isPrivateRule(f.id, d)).map(f => f.id) };
}
/** Report features a coach may see, matching privacy.html "Connecting to a coach": training, form, cardio, food totals,
 * habits and biomechanics. Never cycle, mood, Apple Health sleep or HRV, bloods, skin, hair or rehab (rehab has its own
 * opt-in share). Summary lines that mention any of those are dropped. The phone keeps the full private report. */
export const COACH_REPORT_FEATURES = Object.freeze(['training', 'form', 'cardio', 'nutrition', 'habits', 'biomech']);
export function coachReport(rep) {
  if (!rep || !/^\d{4}-(0[1-9]|1[0-2])$/.test(rep.month || '')) return null;
  // 26 Dec 2026: built from approved typed figures only (js/report-share.js). Saved sentences are never copied.
  const features = (rep.features || []).filter(f => COACH_REPORT_FEATURES.includes(f?.id)).map(f => approvedFeature(f)).filter(Boolean);
  return { month: rep.month, title: new Date(+rep.month.slice(0, 4), +rep.month.slice(5) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), lines: approvedLines(features), features };
}
/** What goes to profiles.brain: today's saved decision (already coach-safe) and the coach copy of the latest report. */
export function brainForSync(S, opts = {}) {
  const b = S?.dayBrain; if (!b) return null;
  const rk = Object.keys(b.reports || {}).sort().pop(), rep = rk ? coachReport({ month: rk, ...b.reports[rk] }) : null;
  // 23 Dec 2026 (master brief §06): the client's own "shorter today" choice reaches the coach once, as one generic row
  // on today's decision (js/decision.js forCoach: the two lengths, never a reason). Built here, never stored.
  let dec = b.sync || null;
  try {
    const t = forCoach(S, opts.day || dec?.day || todayKey(opts.now));
    if (t && (!dec || dec.day === t.day)) dec = { ...(dec || { day: t.day, locked: false, flags: [] }), changes: [...(dec?.changes || []).filter(c => c.rule !== 'client.time'),
      { setting: 'time', value: String(t.minutes), text: `Shorter session today: about ${t.minutes} min${t.planned ? ` (planned ${t.planned})` : ''}`, rule: 'client.time', undone: false, why: 'The client chose this for today' }] };
  } catch { /* the coach copy never blocks a sync */ }
  return dec || rep ? { decision: dec, report: rep } : null;
}
/** The coach's locks and overrides: { at, locks: { 'YYYY-MM-DD': { lock: true } | { intensity } } }. */
export function applyCoach(S, row) {
  if (!row || (!row.locks && !row.report_line)) return false;
  const st = state(S), at = +new Date(row.at || 0);
  if (st.coach && at <= +new Date(st.coach.at || 0)) return false;
  st.coach = { at: row.at, locks: row.locks || {}, reportLine: row.report_line || {} };
  return true;
}
export { RULE, prefsOf };
