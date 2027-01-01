// Today's run as a CONCRETE changed session the member accepts or declines (build 2, 23 Dec 2026).
//
// Before this file js/run-guard.js read the check-in, the heat, Ramadan and the rehab light and printed a line
// ("you could run today's session at easy pace"). The session on screen stayed the same, so the member had to work the
// easier session out herself. Runna and TrainingPeaks hand over the changed session. This file builds it.
//
// Two kinds of change, as QK's rules ask:
//   ACTS AT ONCE (only removes or eases; no button to decline, a run she does anyway can still be logged):
//     hold   the activity gate has stopped exercise today
//     swap   a sore leg area or a replaced joint: the run becomes low-impact cardio
//     guard  pregnancy, after a birth, or blood pressure / heart with no clearance: a hard run becomes easy;
//            the same on a day with the "no hard intervals" safety flag
//   AN OFFER (QK, 22 Dec 2026: a poor check-in offers an easier session, it never forces one):
//     rehab-red, recover, heat-extreme, adjust, day-lighter, ramadan, heat-hot
// One change at a time: the most protective one that applies. Every figure below is [J] coaching judgement, listed in
// docs/clinical-review/training-rehab.md. None of it predicts injury. Pure: no DOM, storage or clock.
// Tested in tests/run-offer.test.mjs.
import { runAdjust, runBan, easyOnly, RUN_SWAP } from './run-guard.js';

export const OFFER = Object.freeze({
  EASY_MIN: 25,        // "20 to 30 easy minutes": the middle [J]
  SWAP_MIN: [20, 45],  // a swapped run lasts about as long as the run would, inside these limits [J]
  MIN_PER_KM: 6.5,     // rough easy minutes per km, the figure js/hybrid.js uses to size a run [J]
  LIGHTER_KM: 0.85,    // "go lighter": the same run, 15% shorter, at easy pace (js/hybrid.js adjustDay uses 0.85) [J]
  HEAT_KM: 0.8,        // extreme heat: easy and a fifth shorter, indoors or before sunrise [J]
  RAMADAN_MIN: 30,     // a fasted run: easy, 30 minutes at most [J]
});
/** For a limit that keeps running easy: an easy run with fast strides at the end is not all easy (they go above interval pace, js/running.js STRIDES band). */
const hasFast = x => isHard(x) || /\bstrides?\b/i.test(`${x?.title || ''} ${x?.detail || ''}`);
const r1 = v => Math.round(v * 10) / 10;
const isHard = x => !!x && (x.hard === true || (x.band && x.band !== 'easy' && x.type !== 'long'));
const kmOf = x => (+x?.km > 0 ? +x.km : null);
const sizeLine = x => (kmOf(x) ? `${r1(kmOf(x))} km` : x?.mins ? `${x.mins} min` : '');
const easyMins = km => (km ? Math.round(km * OFFER.MIN_PER_KM) : null);

const WORDS = {
  hold: () => ({ head: 'No run today', accept: '', keep: '' }),
  swap: () => ({ head: 'Today\'s run is swapped', accept: '', keep: '' }),
  'no-run': () => ({ head: 'No running for now', accept: '', keep: '' }),
  guard: () => ({ head: 'Today\'s run is kept easy', accept: '', keep: '' }),
  lighter: () => ({ head: 'A lighter run today', accept: '', keep: '' }),
  'rehab-red': () => ({ head: 'An easier run is offered', accept: 'Use the easier run', keep: 'Keep my plan' }),
  recover: () => ({ head: 'A recovery run is offered', accept: 'Use the recovery run', keep: 'Keep my plan' }),
  'heat-extreme': () => ({ head: 'A cooler, easier run is offered', accept: 'Use the easier run', keep: 'Keep my plan' }),
  adjust: () => ({ head: 'A lighter run is offered', accept: 'Use the lighter run', keep: 'Keep my plan' }),
  'day-lighter': () => ({ head: 'A lighter run is offered', accept: 'Use the lighter run', keep: 'Keep my plan' }),
  ramadan: () => ({ head: 'A short easy run is offered', accept: 'Use the short run', keep: 'Keep my plan' }),
  'heat-hot': () => ({ head: 'Run by effort today', accept: 'Run by effort', keep: 'Keep my paces' }),
};

/** The changed session for one planned run and one reason. `item` is a run from js/running.js or js/hybrid.js. */
export function changedSession(item, reason) {
  const km = kmOf(item), base = { kind: 'run', key: item?.key ?? null, band: 'easy', hard: false, changed: reason, from: item?.title || 'Run' };
  switch (reason) {
    case 'swap': {
      const m = Math.max(OFFER.SWAP_MIN[0], Math.min(OFFER.SWAP_MIN[1], easyMins(km) || 30));
      return { ...base, kind: 'cardio', title: `Easy bike, swim or walk, ${m} min`, detail: `${m} minutes of ${RUN_SWAP}. No running today.`, km: 0, mins: m };
    }
    // 26 Dec 2026 (audit M01): after a birth or under a care team's limit no distance or minutes are set in its place.
    case 'no-run': return { ...base, kind: 'rest', title: 'No run', detail: 'Running is left out for now. An easy walk is fine if your care team is happy with it.', km: 0, target: null, warmup: null };
    case 'guard': return { ...base, title: `Easy run${km ? `, ${r1(km)} km` : ''}`, detail: 'The same distance at an easy, talking pace. No all-out efforts for now.', km: km || 0 };
    case 'rehab-red':
    case 'recover': return { ...base, type: 'recovery', title: `Easy ${OFFER.EASY_MIN} minutes`, detail: `${OFFER.EASY_MIN} minutes at an easy, talking pace. Walking breaks are fine. Rest is fine too.`, km: 0, mins: OFFER.EASY_MIN };
    case 'heat-extreme': { const k = km ? r1(km * OFFER.HEAT_KM) : 0; return { ...base, title: `Easy run${k ? `, ${k} km` : ''}, indoors or before sunrise`, detail: 'Easy pace, by effort. Leave the hard part out today. Take water.', km: k }; }
    case 'lighter': // the lighter day she chose herself: the same size as "go lighter"
    case 'day-lighter':
    case 'adjust': { const k = km ? r1(km * OFFER.LIGHTER_KM) : 0; return { ...base, title: `Easy run${k ? `, ${k} km` : ''}`, detail: 'A little shorter, at easy pace. The hard session can wait for a better day this week.', km: k }; }
    case 'ramadan': { const m = Math.min(OFFER.RAMADAN_MIN, easyMins(km) || OFFER.RAMADAN_MIN); return { ...base, title: `Easy ${m} minutes`, detail: `${m} minutes easy, shortly before iftar or after it. Hard running fits better after iftar.`, km: 0, mins: m }; }
    case 'heat-hot': return { ...base, band: item?.band || 'easy', hard: !!item?.hard, title: item?.title || 'Run', detail: `${item?.detail ? `${item.detail} ` : ''}Run by effort, not pace. Go early or indoors.`, km: km || 0, byEffort: true };
    default: return null;
  }
}

/**
 * What today's run becomes.
 * @param ctx    js/app.js runGuardCtx(): { gate, areas, guards, level, rehabLight, ramadan, heat, noHardIntervals, lighter: she chose a lighter day today, dayLighter: the day plan is lighter }
 * @param items  today's plan items (runs carry kind 'run')
 * @returns null (nothing to change) or
 *   { reason, auto (acts at once), hold, why (one line), head, accept, keep, pairs: [{ key, before: { title, size }, after }], notes: [other lines] }
 */
export function runOffer(ctx = {}, items = []) {
  const runs = (items || []).filter(x => x?.kind === 'run');
  const g = runAdjust(ctx, items.map(x => (x?.kind === 'run' && x.band == null && x.hard ? { ...x, band: 'hard' } : x)));
  if (g.hold) return { reason: 'hold', auto: true, hold: true, why: g.lines[0] || 'No run today.', ...WORDS.hold(), pairs: [], notes: [] };
  if (!runs.length) return null;
  const hard = runs.filter(isHard);
  const pick = (reason, list, why, auto = false) => ({ reason, auto, hold: false, why, ...WORDS[reason](),
    pairs: list.map(x => ({ key: x.key ?? null, before: { title: x.title || 'Run', size: sizeLine(x) }, after: changedSession(x, reason) })),
    notes: g.lines.filter(l => l !== why && !(reason === 'guard' && /^Keep today at an easy/.test(l))).slice(0, 2) });
  if (g.ban && g.ban !== 'joint') return pick('no-run', runs, g.lines[0], true);
  if (g.swap) return pick('swap', runs, g.lines[0], true);
  const fast = easyOnly(ctx.guards) ? runs.filter(hasFast) : [];
  if (fast.length) return pick('guard', fast, 'Hard running is off for now, so today\'s run is easy.', true);
  // The day's safety flag (js/run-guard.js ctx.noHardIntervals, 29 Dec 2026): a hard run becomes easy at once, like the limits above. The reason stays on Home.
  if (ctx.noHardIntervals && hard.length) return pick('guard', hard, 'No hard intervals today: keep this run at an easy, talking pace.', true);
  // She already said yes to a lighter day (Cycle, js/cycle/energy.js lighterToday): not asked twice. Her own tap only, never a cycle phase, and the line names no reason.
  if (ctx.lighter === true && hard.length) return pick('lighter', hard, 'You chose a lighter day today.', true);
  if (ctx.rehabLight === 'red') return pick('rehab-red', runs, 'Your rehab pain went over its limit last time.');
  if (ctx.level === 'recover') return pick('recover', runs, 'Your check-in says recover.');
  if (ctx.heat === 'extreme' && hard.length) return pick('heat-extreme', hard, 'It is extremely hot today.');
  if (ctx.level === 'adjust' && hard.length) return pick('adjust', hard, 'Your check-in says go lighter.');
  if (ctx.dayLighter === true && hard.length) return pick('day-lighter', hard, 'Today\'s plan is lighter.'); // 31 Dec 2026: the gym was lighter and the run never heard
  if (ctx.ramadan && hard.length) return pick('ramadan', hard, 'You are fasting, and today is a hard run.');
  if (ctx.heat === 'hot') return pick('heat-hot', runs, 'It is hot outside.');
  return g.lines.length ? { reason: 'note', auto: true, hold: false, why: g.lines[0], head: 'Today', accept: '', keep: '', pairs: [], notes: g.lines.slice(1, 3) } : null;
}

/* ---------- Her choice, for today only ---------- */
/** S.runOffer = { day: 'YYYY-MM-DD', reason, choice: 'accept' | 'keep', at }. A new day or a new reason asks again. */
export const choiceToday = (S, day, reason) => (S?.runOffer?.day === day && S.runOffer.reason === reason ? S.runOffer.choice : null);
export function choose(S, day, reason, choice, at = Date.now()) {
  if (choice !== 'accept' && choice !== 'keep') { delete S.runOffer; return null; }
  return (S.runOffer = { day, reason, choice, at });
}

/**
 * Today's items after the change. An at-once change always applies; an offer applies only after her "accept".
 * @returns { items, state: 'none' | 'auto' | 'ask' | 'accepted' | 'kept', offer }
 */
export function applyOffer(items = [], offer = null, choice = null) {
  if (!offer || !offer.pairs?.length) return { items, state: offer?.hold ? 'auto' : 'none', offer };
  const state = offer.auto ? 'auto' : choice === 'accept' ? 'accepted' : choice === 'keep' ? 'kept' : 'ask';
  if (state === 'ask' || state === 'kept') return { items, state, offer };
  const by = new Map(offer.pairs.map(p => [p.key, p.after]));
  return { items: items.map(x => (x?.kind === 'run' && by.has(x.key ?? null) ? { ...x, ...by.get(x.key ?? null), planned: { title: x.title, km: x.km || 0 } } : x)), state, offer };
}

/** Today's items as they now stand: an at-once change, or an offer she accepted today. The Running page, the calendar, Home and Muhammad all read this one rule (29 Dec 2026). */
export function todayRuns(items, ctx, S, day) { const o = runOffer(ctx, items); return applyOffer(items, o, o ? choiceToday(S, day, o.reason) : null).items; }

/**
 * Any day's items (today, later this week, another week) under a "no running" limit: every run becomes what is left of
 * it, everything else stays. With no limit the items come back untouched. Used by the run plan, the hybrid week, the
 * calendar and today's decision, so no screen, link or restored plan still shows a run (26 Dec 2026, audit M01).
 */
export function banRuns(items = [], guards = null) {
  const ban = runBan(guards); if (!ban) return items;
  return items.map(x => (x?.kind === 'run' ? { ...x, ...changedSession({ ...x, key: x.key ?? x.id }, ban.id === 'joint' ? 'swap' : 'no-run'), target: null, warmup: null, gap: undefined, planned: { title: x.title, km: x.km || 0 } } : x));
}

/**
 * Any day's items while a condition keeps running easy: each hard run becomes the same easy run today's card would give, so
 * later weeks, the bars and the calendar never show a hard run that will not be asked of her (29 Dec 2026). Done runs stay.
 */
export function easyRuns(items = [], guards = null) {
  if (!easyOnly(guards)) return items;
  return items.map(x => (x?.kind === 'run' && !x.done && hasFast(x) ? { ...x, ...changedSession({ ...x, key: x.key ?? x.id }, 'guard'), target: null, warmup: null, blocks: null, gap: undefined, planned: { title: x.title, km: x.km || 0 } } : x));
}
