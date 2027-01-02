// The "Cycle & life stage" card (QK female brief, 23 Dec 2026, Layer 1). Pure: no DOM, storage or clock (pass `now`).
// Screens: js/lifestage-card-ui.js. What the answers restrict: js/stage-resolver.js. Tests: tests/lifestage-card.test.mjs.
//
// One optional card, offered by itself to an adult who chose Female at sign-up, before any lab checklist, calorie target
// or workout is made. Anyone else (adult) can open it by hand under Health. Under 18 it is not offered: the under-18
// rules are unchanged and a doctor or midwife leads there.
//
// The choice of Female only decides that the card is OFFERED. Nothing is inferred from it, nothing is tracked, and no
// sharing is switched on.
//
// Stored in S.profile.lifeCard, on this phone only (js/sync.js sends named fields and this is not one):
//   { v, state: 'answered' | 'none' | 'skipped' | 'declined', at, n,
//     consent: { plan: <ms> | null, log: [{ change, at }] },
//     pattern: 'regular' | 'irregular' | 'noPeriods' | null,      // menstrual pattern, kept apart from life stage
//     unsure: boolean,                                             // "I'm unsure": never erases the other answers
//     stages: { trying, pregnant, postpartum, breastfeeding, perimenopause, menopause, postmenopause },
//     detail: { … optional follow-up answers … }, asked: { followUpId: <ms> }, episodes: [{ kind, from, to }],
//     feel: { day, v }, feelLog: [{ day, v }], offers: { id: { at, answer } }, readiness: { … }, runOk: { … } }
// Answers are saved ONLY when the person chooses "Use for my plan". "Don't save" stores the fact that they were asked
// (state 'declined') and nothing else. Skip and None are different: a skip is "not answered", None is their answer.
//
// With plan permission the four answers the rest of the app already understands (pregnant, trying, breastfeeding,
// postpartum) go to js/lifestage.js as the source 'health', so every plan consumer that reads lifeStage() obeys them
// with no second reader. Exact weeks and dates stay in this record; other modules get yes/no only.
import { pregEndedAt, setLifeStage, setBreastfeeding, dropLifeStage, lifeStage, noteCutHold, keepStage } from './lifestage.js';

export const CARD_VERSION = 'life-card-1.0.0';
export const TITLE = 'Cycle & life stage', QUESTION = 'What should your plan take into account?', HINT = 'Select all that apply. You can skip this and change it later.';
/** The chips, in the brief's order. group: 'pattern' answers are one-of; 'stage' answers can overlap. */
export const OPTIONS = Object.freeze([
  { id: 'regular', group: 'pattern', label: 'My periods are regular' },
  { id: 'irregular', group: 'pattern', label: 'My periods are irregular' },
  { id: 'noPeriods', group: 'pattern', label: 'I\'m not having periods' },
  { id: 'trying', group: 'stage', label: 'I\'m trying to conceive' },
  { id: 'pregnant', group: 'stage', label: 'I\'m pregnant' },
  { id: 'postpartum', group: 'stage', label: 'I\'m recovering after birth' },
  { id: 'breastfeeding', group: 'stage', label: 'I\'m breastfeeding or pumping' },
  { id: 'perimenopause', group: 'stage', label: 'I\'m in perimenopause' },
  { id: 'menopause', group: 'stage', label: 'I\'ve reached menopause' },
  { id: 'unsure', group: 'unsure', label: 'I\'m unsure' },
  { id: 'none', group: 'none', label: 'None of these' },
]);
/** The simple sign-up (QK, 1 Jan 2027): the same answers, by the same ids, in one or two words and two groups. */
export const SHORT = Object.freeze({ regular: 'Regular', irregular: 'Irregular', noPeriods: 'No periods', trying: 'Trying to conceive', pregnant: 'Pregnant', postpartum: 'Recovering after birth', breastfeeding: 'Breastfeeding or pumping', perimenopause: 'Perimenopause', menopause: 'Menopause', unsure: 'Not sure', none: 'None of these' });
export const SHORT_GROUPS = Object.freeze([['Periods', ['regular', 'irregular', 'noPeriods']], ['Right now', ['trying', 'pregnant', 'postpartum', 'breastfeeding', 'perimenopause', 'menopause']], ['', ['unsure', 'none']]]);
export const PATTERNS = Object.freeze(['regular', 'irregular', 'noPeriods']);
export const STAGE_IDS = Object.freeze(['trying', 'pregnant', 'postpartum', 'breastfeeding', 'perimenopause', 'menopause', 'postmenopause']);
const OPTION_IDS = OPTIONS.map(o => o.id);
/** What saving changes and what stays private, shown before anything is saved. */
export const CONSENT_LINES = Object.freeze([
  'If you choose "Use for my plan", your training, food, supplement and test suggestions work around these answers.',
  'They stay on this phone. Your coach does not see them. Cycle tracking is separate and stays private.',
]);
export const USE_LABEL = 'Use for my plan', DONT_LABEL = 'Don\'t save', SKIP_LABEL = 'Skip for now', CONTINUE_LABEL = 'Continue';

export const isAdult = p => +p?.age >= 18 || (!(+p?.age > 0) && p?.ageBand === '18+');
/** Offered by itself: an adult whose own sign-up answer is Female. Never from a default sex nobody chose. */
export const autoOffer = p => isAdult(p) && (p?.gender === 'woman' || (p?.gender !== 'man' && p?.sex === 'female' && p?.sexGiven === true));
/** Opened by hand under Health: any adult. */
export const manualOffer = p => isAdult(p);
export const cardOf = S => S?.profile?.lifeCard || null;
/** 'unasked' | 'skipped' | 'declined' | 'none' | 'answered' */
export const cardState = S => cardOf(S)?.state || 'unasked';
export const planPermitted = S => !!cardOf(S)?.consent?.plan;
/** Sign-up: show the card now? Once only. */
export const askAtSignup = S => autoOffer(S?.profile) && cardState(S) === 'unasked';
/** Me → Health profile: offer it once to someone eligible who was never asked (an account from before the card). */
export const offerOnce = S => autoOffer(S?.profile) && cardState(S) === 'unasked';

/** A tap on a chip. picks: the ids ticked now. Returns the new list. Never drops an answer silently:
 *  the three period answers replace each other, "None of these" replaces everything (and anything replaces it), and
 *  "I'm unsure" sits beside the other answers. */
export function toggle(picks = [], id) {
  if (!OPTION_IDS.includes(id)) return [...picks];
  const on = new Set(picks);
  if (on.has(id)) { on.delete(id); return OPTION_IDS.filter(x => on.has(x)); }
  if (id === 'none') return ['none'];
  on.delete('none');
  if (PATTERNS.includes(id)) for (const k of PATTERNS) on.delete(k);
  on.add(id);
  return OPTION_IDS.filter(x => on.has(x));
}
/** Pairs worth one private question before saving. Nothing is discarded: she confirms or corrects. */
export function conflicts(picks = []) {
  const on = new Set(picks), out = [];
  if (on.has('pregnant') && on.has('regular')) out.push({ id: 'pregnant-regular', ask: 'You chose pregnant and regular periods. Keep both?' });
  if (on.has('pregnant') && on.has('postpartum')) out.push({ id: 'pregnant-postpartum', ask: 'You chose pregnant and recovering after a birth. Keep both?' });
  if (on.has('pregnant') && on.has('trying')) out.push({ id: 'pregnant-trying', ask: 'You chose pregnant and trying to conceive. Keep both?' });
  if (on.has('menopause') && on.has('regular')) out.push({ id: 'menopause-regular', ask: 'You chose menopause and regular periods. Keep both?' });
  if (on.has('menopause') && on.has('pregnant')) out.push({ id: 'menopause-pregnant', ask: 'You chose menopause and pregnant. Keep both?' });
  return out;
}
/** The chips that read as ticked now. */
export function picksOf(S) {
  const c = cardOf(S); if (!c || !['answered', 'none'].includes(c.state)) return [];
  if (c.state === 'none') return ['none'];
  const out = [];
  if (c.pattern) out.push(c.pattern);
  for (const k of ['trying', 'pregnant', 'postpartum', 'breastfeeding', 'perimenopause', 'menopause']) if (c.stages?.[k] || (k === 'menopause' && c.stages?.postmenopause)) out.push(k);
  if (c.unsure) out.push('unsure');
  return out;
}
const log = (c, change, at) => { (c.consent ||= { plan: null, log: [] }).log = [...(c.consent.log || []), { change, at }].slice(-40); };
const dropTick = S => { // the older single tick is answered by the card, so it goes (her own explicit answer replaces it)
  const p = S.profile, supp = S.food?.supp; let ch = false;
  if ((p.healthFlags || []).includes('pregnant')) { p.healthFlags = p.healthFlags.filter(x => x !== 'pregnant'); ch = true; }
  if ((supp?.flags || []).includes('pregnant')) { supp.flags = supp.flags.filter(x => x !== 'pregnant'); ch = true; }
  return ch;
};
function syncOut(S, at) {
  const p = S.profile, c = p.lifeCard, st = c?.consent?.plan ? c.stages || {} : null;
  if (!st) return dropLifeStage(p, 'health');
  const ch = setLifeStage(p, 'health', { pregnant: !!st.pregnant, trying: !!st.trying, breastfeeding: !!st.breastfeeding, postpartum: !!st.postpartum }, at);
  let ls = null; try { ls = lifeStage(S); } catch { /* nothing to hold */ }
  return noteCutHold(p, ls, at) || ch;
}
/**
 * Save the card. a = { picks: [ids], use: true | false }.
 * use: true  → "Use for my plan": answers saved and the plan works around them at once.
 * use: false → "Don't save": nothing sensitive is written; an earlier saved answer is removed (a withdrawn permission).
 * Returns cardState(S).
 */
export function applyCard(S, { picks = [], use = false } = {}, now) {
  const p = (S.profile ||= {}), before = p.lifeCard || {}, on = new Set(picks.filter(x => OPTION_IDS.includes(x)));
  if (!use) { p.lifeCard = { v: CARD_VERSION, state: 'declined', at: now, n: before.n || 0, consent: { plan: null, log: [...(before.consent?.log || []), { change: before.consent?.plan ? 'plan:withdrawn' : 'plan:declined', at: now }].slice(-40) } }; dropLifeStage(p, 'health'); return 'declined'; }
  if (!on.size) return skipCard(S, now);
  const none = on.has('none') && on.size === 1, was = before.stages || {};
  const stages = { trying: on.has('trying'), pregnant: on.has('pregnant'), postpartum: on.has('postpartum'), breastfeeding: on.has('breastfeeding'), perimenopause: on.has('perimenopause'),
    menopause: on.has('menopause'), postmenopause: on.has('menopause') && !!was.postmenopause };
  const c = { ...before, v: CARD_VERSION, state: none ? 'none' : 'answered', at: now, n: before.n || 0, pattern: PATTERNS.find(k => on.has(k)) || null, unsure: on.has('unsure'), stages,
    detail: { ...(before.detail || {}) }, asked: { ...(before.asked || {}) }, episodes: [...(before.episodes || [])], consent: { plan: before.consent?.plan || now, log: before.consent?.log || [] } };
  if (!before.consent?.plan) log(c, 'plan:on', now);
  // Episodes: one open record per pregnancy and per recovery, so a clearance or a reminder from an earlier one never
  // carries over. Ending is quiet: no reason is asked, nothing is assumed (never a birth, never breastfeeding).
  for (const kind of ['pregnant', 'postpartum', 'breastfeeding']) {
    const open = c.episodes.findLast?.(e => e.kind === kind && !e.to) || [...c.episodes].reverse().find(e => e.kind === kind && !e.to);
    if (stages[kind] && !open) c.episodes.push({ kind, id: `${kind}-${now}`, from: now, to: null });
    if (!stages[kind] && open) open.to = now;
  }
  c.episodes = c.episodes.slice(-12);
  // Answers that belong to a stage she no longer ticks are removed with it (no stale weeks, dates or approvals).
  if ((was.pregnant && !stages.pregnant) || (was.postpartum && !stages.postpartum)) delete c.asked.restrictionsAfter;
  if (!stages.pregnant) delete c.detail.pregnancy;
  if (!stages.postpartum) { delete c.asked.ppSince; /* the next birth is asked about afresh */ delete c.detail.postpartum; delete c.runOk; delete c.readiness; }
  // A pregnancy that starts or ends beside a recovery still ticked: what she said about that birth, and any approval, is over.
  if (stages.postpartum && was.postpartum && !!was.pregnant !== stages.pregnant) { delete c.asked.ppSince; delete c.detail.postpartum; delete c.runOk; delete c.readiness; }
  if (!stages.breastfeeding) delete c.detail.feeding;
  if (!stages.perimenopause && !stages.menopause) delete c.detail.midlife;
  if (!stages.trying) delete c.detail.trying;
  p.lifeCard = c;
  if (!(c.unsure && on.size === 1)) dropTick(S); // "unsure" alone leaves the older tick, and its safeguards, in place
  syncOut(S, now);
  return c.state;
}
/** "None of these" on its own: her answer, with nothing sensitive in it, so no permission is needed or implied. */
export function applyNone(S, now) {
  const p = (S.profile ||= {}), before = p.lifeCard || {};
  p.lifeCard = { v: CARD_VERSION, state: 'none', at: now, n: before.n || 0, consent: { plan: null, log: [...(before.consent?.log || []), ...(before.consent?.plan ? [{ change: 'plan:withdrawn', at: now }] : [])].slice(-40) } };
  if (p.lifeStageFrom?.health) setLifeStage(p, 'health', { pregnant: false, trying: false, breastfeeding: false, postpartum: false }, now); // an ending said here is noted before the answer goes
  dropTick(S); dropLifeStage(p, 'health');
  return 'none';
}
/**
 * "Use it in the whole app": a stage she ended in one place ends in every other one (js/lifestage.js openChange).
 * The paused calorie cut stays paused until she restarts it. Cycle's own record is encrypted and hers to change there,
 * so when Cycle is the place that still says yes, nothing is changed in it. @returns 'done' | 'cycle' (Cycle still says yes)
 */
export function endEverywhere(S, k, now) {
  const p = S?.profile; if (!p || !['pregnant', 'postpartum', 'breastfeeding', 'trying'].includes(k)) return null;
  try { noteCutHold(p, lifeStage(S), now); } catch { /* nothing declared */ }
  const c = cardOf(S), r = S.beauty?.skin?.routine;
  if (c?.consent?.plan && c.stages?.[k]) { const left = picksOf(S).filter(x => x !== k); applyCard(S, { picks: left.length ? left : ['none'], use: true }, now); }
  if (r?.answers?.preg === k) r.answers.preg = 'no'; // the skin routine's own question
  for (const src of Object.keys(p.lifeStageFrom || {})) if (src !== 'cycle' && p.lifeStageFrom[src]?.[k]) setLifeStage(p, src, { ...p.lifeStageFrom[src], [k]: false }, now);
  if (k === 'trying') { if (p.tryingToConceive) p.tryingToConceive = false; p.healthFlags = (p.healthFlags || []).filter(x => !/^trying|conceiv/i.test(x)); }
  if (k === 'pregnant') { dropTick(S); if (p.pregnant) p.pregnant = false; if (S.beauty?.pregnant) S.beauty.pregnant = false; if (p.health?.pregnant) p.health = { ...p.health, pregnant: false }; }
  if (k === 'breastfeeding') { for (const src of Object.keys(p.breastfeedingFrom || {})) if (src !== 'cycle' && p.breastfeedingFrom[src]) setBreastfeeding(p, src, false); if (!p.breastfeedingFrom?.cycle) p.breastfeeding = false; if ((p.healthFlags || []).includes('breastfeeding')) p.healthFlags = p.healthFlags.filter(x => x !== 'breastfeeding'); }
  const still = !!p.lifeStageFrom?.cycle?.[k];
  if (still) keepStage(S, k, now); else if (p.stageChange?.[k]) { const { [k]: _, ...rest } = p.stageChange; p.stageChange = rest; }
  return still ? 'cycle' : 'done';
}
/** "Skip for now": not answered. Never touches a saved answer. */
export function skipCard(S, now) {
  const p = (S.profile ||= {}), c = p.lifeCard;
  if (c && ['answered', 'none', 'declined'].includes(c.state)) return c.state;
  p.lifeCard = { v: CARD_VERSION, state: 'skipped', at: now, n: (c?.n || 0) + 1, consent: { plan: null, log: c?.consent?.log || [] } };
  return 'skipped';
}
/** "Stop using this for my plan": the answers are deleted here and everywhere they were passed on. General checks stay. */
export function withdraw(S, now) { return applyCard(S, { picks: [], use: false }, now); }

/* ---------- Follow-ups: at most one short question at a time, all optional ---------- */
// Order = priority: current care restrictions first, then what changes today's plan. Nothing here asks for a loss,
// intimate history or details of a baby. `need` says which answer brings the question up.
const opt = (...pairs) => pairs.map(([v, label]) => ({ v, label }));
export const FOLLOW_UPS = Object.freeze([
  { id: 'restrictions', need: c => c.stages.pregnant || c.stages.postpartum, key: ['care', 'restrictions'],
    q: 'Has your doctor or midwife told you to limit activity?', options: opt(['no', 'No'], ['yes', 'Yes'], ['unsure', 'I\'m not sure']) },
  // The limit itself never lifts by itself. After the pregnancy or recovery it was given for, she is asked once more.
  { id: 'restrictionsAfter', need: c => !c.stages.pregnant && !c.stages.postpartum && ['yes', 'unsure'].includes(c.detail?.care?.restrictions), again: true, key: ['care', 'restrictions'],
    q: 'Is your activity still limited by your doctor or midwife?', options: opt(['no', 'No'], ['yes', 'Yes'], ['unsure', 'I\'m not sure']) },
  { id: 'ppSince', need: c => c.stages.postpartum, key: ['postpartum', 'since'],
    q: 'About how long since the birth?', options: opt(['w0-6', 'Under 6 weeks'], ['w6-12', '6 to 12 weeks'], ['m3-6', '3 to 6 months'], ['m6-12', '6 to 12 months'], ['m12+', 'Over a year'], ['skip', 'Rather not say']) },
  { id: 'pregWeek', need: c => c.stages.pregnant, key: ['pregnancy', 'weekBand'],
    q: 'How far along are you, if you know?', options: opt(['t1', 'Up to 13 weeks'], ['t2', '14 to 27 weeks'], ['t3', '28 weeks or more'], ['unknown', 'I don\'t know']),
    then: { key: ['pregnancy', 'weekSource'], q: 'Who gave you that?', options: opt(['clinician', 'My doctor or midwife'], ['self', 'My own estimate']) } },
  { id: 'feeding', need: c => c.stages.breastfeeding, key: ['feeding', 'pattern'],
    q: 'How are you feeding at the moment?', options: opt(['exclusive', 'Breastfeeding'], ['mixed', 'Breast and bottle'], ['pumping', 'Pumping'], ['weaning', 'Weaning'], ['skip', 'Rather not say']) },
  { id: 'tryingAdvice', need: c => c.stages.trying, key: ['trying', 'advice'],
    q: 'Have you had medical advice about preparing?', options: opt(['yes', 'Yes'], ['no', 'Not yet'], ['skip', 'Rather not say']) },
  { id: 'midlifeHelp', need: c => c.stages.perimenopause || c.stages.menopause, key: ['midlife', 'help'], multi: true,
    q: 'What would you like help with?', options: opt(['flushes', 'Hot flushes'], ['sleep', 'Sleep'], ['mood', 'Mood'], ['joints', 'Joint discomfort'], ['training', 'Training feels different']) },
  { id: 'post', need: c => c.stages.menopause, key: ['midlife', 'post'],
    q: 'Has it been over a year since your last period?', options: opt(['yes', 'Yes'], ['no', 'No'], ['unsure', 'I\'m not sure']) },
  { id: 'boneLimits', need: c => c.stages.perimenopause || c.stages.menopause, key: ['midlife', 'boneLimits'],
    q: 'Has a doctor given you bone or joint limits for exercise?', options: opt(['no', 'No'], ['yes', 'Yes'], ['unsure', 'I\'m not sure']) },
  { id: 'tracking', need: c => !!c.pattern && c.pattern !== 'noPeriods', key: ['cycle', 'wantsTracking'],
    q: 'Would you like private period tracking?', options: opt(['yes', 'Yes, show me'], ['no', 'No thanks']) },
]);
/** Weeks since the birth, at least: the lowest week of the answer she picked, plus the time since she picked it. null = not said. */
/** Whole weeks from `at` to now; 0 when either is not a real time (a damaged date must never read as "long ago"). */
const since = (at, now) => (typeof at === 'number' && Number.isFinite(at) && Number.isFinite(now) ? Math.max(0, Math.floor((now - at) / (7 * 864e5))) : 0);
const SINCE_WEEKS = Object.freeze({ 'w0-6': 0, 'w6-12': 6, 'm3-6': 13, 'm6-12': 26, 'm12+': 52 });
export function birthWeeks(S, now) {
  const pp = cardOf(S)?.detail?.postpartum, lo = SINCE_WEEKS[pp?.since];
  return lo == null ? null : lo + since(pp.at, now);
}
/** Weeks since the birth from everything she has said outside Cycle: the card, Home's one question (kept in profile.birthSince
 *  when she has no card) and the birth date asked in Food. The most careful one counts. null = not known. A date over
 *  6 weeks before she said she was recovering may be an earlier baby's, so it answers nothing by itself. Cycle's own date stays in Cycle: her permission there covers
 *  yes or no answers, not dates, so she is asked once instead. */
export function birthKnown(S, now) {
  const p = S?.profile || {}, out = [], card = birthWeeks(S, now), own = SINCE_WEEKS[p.birthSince?.since], born = Date.parse(`${p.babyBorn || ''}T00:00`), wk = 7 * 864e5;
  if (card != null) out.push(card);
  if (own != null) out.push(own + since(p.birthSince.at, now));
  if (Number.isFinite(born) && now >= born && recoveryFrom(S, now) - born <= EARLY_BIRTH_WEEKS * wk) out.push(Math.floor((now - born) / wk));
  return out.length ? Math.min(...out) : null;
}
const pregEnd = S => Math.max(pregEndedAt(S?.profile), ...(cardOf(S)?.episodes || []).filter(e => e.kind === 'pregnant').map(e => e.to || 0));
/** The first day we know she was recovering: the card's own record, else the day she said it anywhere, else today. */
const saidFrom = (S, now) => { const open = (cardOf(S)?.episodes || []).filter(e => e.kind === 'postpartum' && !e.to).pop(), at = open ? open.from : S?.profile?.ppFrom; return Number.isFinite(at) && at <= now ? at : now; };
const recoveryFrom = (S, now) => Math.max(saidFrom(S, now), pregEnd(S)); // a pregnancy that ended since starts it again
/** The first weeks after a birth. Not said, or skipped, is the most careful case: it counts from the day she said she was
 *  recovering (the birth was no later than that), and from today when even that is not known. Call only while she is recovering. [J] */
export function earlyBirth(S, now) {
  const w = birthKnown(S, now); if (w != null) return { early: w < EARLY_BIRTH_WEEKS, known: true };
  return { early: !(now - recoveryFrom(S, now) >= EARLY_BIRTH_WEEKS * 7 * 864e5), known: false };
}
/** A "recovering" left over from before a pregnancy that has since ended says nothing about how it ended: never ask then. */
const mayAskBirth = (S, now) => saidFrom(S, now) >= pregEnd(S);
/** Ask once, wherever she said it: recovering now, not pregnant, not known, not asked before, and she has not refused the card. */
export function birthAskDue(S, now) {
  const c = cardOf(S), p = S?.profile || {}; if (c?.state === 'declined' || c?.asked?.ppSince || p.birthSince) return false;
  try { const l = lifeStage(S); return !!l.postpartum && !l.pregnant && mayAskBirth(S, now) && birthKnown(S, now) == null; } catch { return false; }
}
/** Her tap on that question ('skip' is kept as asked). */
export function saveBirthSince(S, v, now) {
  if (v !== 'skip' && !(v in SINCE_WEEKS)) return false;
  const c = cardOf(S); if (c?.consent?.plan && c.stages?.postpartum) return answerFollowUp(S, 'ppSince', v, now);
  S.profile.birthSince = v === 'skip' ? { asked: now } : { since: v, at: now, asked: now }; return true;
}
/** No longer recovering: an answer about that birth never speaks for another one. */
export function dropBirthSince(S) { try { if (S?.profile?.birthSince && !lifeStage(S).postpartum) { delete S.profile.birthSince; return true; } } catch { /* nothing declared */ } return false; }
export const EARLY_BIRTH_WEEKS = 6; // NHS and POGP: nothing heavier than the baby until then after a caesarean; used for every birth [J]
const get = (c, [a, b]) => c.detail?.[a]?.[b];
/** The one follow-up to ask now, or null. Asked once each: an answer or a skip both settle it. */
export function nextFollowUp(S) {
  const c = cardOf(S); if (!c || c.state !== 'answered' || !c.consent?.plan) return null;
  return FOLLOW_UPS.find(f => f.need(c) && (f.again || get(c, f.key) === undefined) && !c.asked?.[f.id] && !(f.id === 'ppSince' && (birthKnown(S, Date.now()) != null || !mayAskBirth(S, Date.now())))) || null; // a birth date already given in Food is not asked for again
}
/** Save a follow-up answer (value, or a list for a multi question), or a skip (value undefined). */
export function answerFollowUp(S, id, value, now, more) {
  const c = cardOf(S), f = FOLLOW_UPS.find(x => x.id === id); if (!c || !f || !c.consent?.plan) return false;
  (c.asked ||= {})[id] = now;
  if (value === undefined || value === 'skip' || (Array.isArray(value) && !value.length)) return true;
  const ok = f.multi ? (Array.isArray(value) ? value : [value]).filter(v => f.options.some(o => o.v === v)) : f.options.some(o => o.v === value) ? value : undefined;
  if (ok === undefined) return true;
  if (id === 'ppSince') delete S.profile.birthSince; // her newest answer is the one that counts
  ((c.detail ||= {})[f.key[0]] ||= {})[f.key[1]] = ok; c.detail[f.key[0]].at = now;
  if (f.then && more !== undefined && f.then.options.some(o => o.v === more)) c.detail[f.then.key[0]][f.then.key[1]] = more;
  if (id === 'post') c.stages.postmenopause = ok === 'yes';
  return true;
}

/* ---------- "How are you feeling today?" ---------- */
export const FEEL = Object.freeze({ usual: 'As usual', easier: 'I need an easier day', wrong: 'Something feels wrong' });
/** Record today's answer (or 'skip': nothing kept, never held against her). day: 'YYYY-MM-DD'. */
export function setFeel(S, v, day, now) {
  const c = cardOf(S); if (!c || !c.consent?.plan) return false;
  if (v === 'skip') { c.feel = { day, v: 'skip', at: now }; return true; }
  if (!(v in FEEL)) return false;
  c.feel = { day, v, at: now };
  c.feelLog = [...(c.feelLog || []).filter(x => x.day !== day), { day, v }].slice(-60);
  // New pain or "something feels wrong" stops any progression she was cleared for: readiness is asked again.
  if (v === 'wrong' && c.readiness) c.readiness = { ...c.readiness, ok: false, stoppedAt: now };
  return true;
}
export const feelToday = (S, day) => (cardOf(S)?.feel?.day === day ? cardOf(S).feel.v : null);
const dayNum = d => Math.round(Date.parse(d + 'T12:00:00Z') / 864e5);
/**
 * A possible pattern from her own answers, or null: an easier day asked for on 3 or more days of the last 14 [J].
 * Shown with the days themselves; never given a cause. A declined offer stays declined until something changes.
 */
export function patternOffer(S, day) {
  const c = cardOf(S); if (!c?.consent?.plan) return null;
  const days = (c.feelLog || []).filter(x => x.v === 'easier' && dayNum(day) - dayNum(x.day) >= 0 && dayNum(day) - dayNum(x.day) < 14).map(x => x.day);
  if (days.length < 3) return null;
  const last = c.offers?.lighterWeek;
  if (last && (last.answer === 'no' || last.answer === 'yes') && days.every(d => d <= last.day)) return null;
  return { id: 'lighterWeek', days, text: `You asked for an easier day on ${days.length} of the last 14 days. Want a lighter week? You can undo it any time.` };
}
export function answerOffer(S, id, answer, day, now) {
  const c = cardOf(S); if (!c?.consent?.plan || !['yes', 'no'].includes(answer)) return false;
  (c.offers ||= {})[id] = { answer, day, at: now, until: answer === 'yes' ? dayNum(day) + 7 : null, helped: null };
  return true;
}
/** A lighter week she accepted is on until its end, or until she undoes it. */
export const lighterWeekOn = (S, day) => { const o = cardOf(S)?.offers?.lighterWeek; return !!o && o.answer === 'yes' && o.until != null && dayNum(day) < o.until; };
export function undoOffer(S, id, now) { const o = cardOf(S)?.offers?.[id]; if (!o || o.answer !== 'yes') return false; o.until = null; o.undoneAt = now; return true; }
/** After a lighter week ends: ask once whether it helped. */
export const askHelped = (S, day) => { const o = cardOf(S)?.offers?.lighterWeek; return !!o && o.answer === 'yes' && o.until != null && dayNum(day) >= o.until && o.helped == null; };
export function setHelped(S, v, now) { const o = cardOf(S)?.offers?.lighterWeek; if (!o) return false; o.helped = v === 'yes' ? 'yes' : v === 'no' ? 'no' : 'skip'; o.helpedAt = now; return true; }

/* ---------- Return to running and impact after a birth ---------- */
// A general "a doctor has cleared me to exercise" never opens running or impact after a birth (js/train-guard.js).
// It takes BOTH: her own statement that her doctor, midwife or physio has said running or impact is fine for THIS
// recovery (kept as self-reported, never shown as a verified medical clearance), and a readiness check with no symptom
// ticked. New pain or "something feels wrong" closes it again. [J] criteria; docs/clinical-review/life-stage.md LS-PP-2.
export const READINESS_ITEMS = Object.freeze([
  { id: 'leak', label: 'Leaking when I cough, laugh or move' },
  { id: 'heavy', label: 'Heaviness or dragging in the pelvis' },
  { id: 'pain', label: 'Pain in the pelvis, back, tummy or wound' },
  { id: 'bleed', label: 'Bleeding that is not a period' },
]);
export const RUN_OK_DAYS = 180; // [J] her statement is asked again after about six months
const episodeOf = (c, kind) => [...(c?.episodes || [])].reverse().find(e => e.kind === kind && !e.to) || null;
export function setRunOk(S, yes, now) {
  const c = cardOf(S); if (!c?.consent?.plan || !c.stages?.postpartum) return false;
  if (!yes) { delete c.runOk; return true; }
  c.runOk = { at: now, source: 'self-reported', episode: episodeOf(c, 'postpartum')?.id || null, scope: 'running and impact' };
  return true;
}
export function setReadiness(S, ticked = [], now) {
  const c = cardOf(S); if (!c?.consent?.plan || !c.stages?.postpartum) return false;
  const items = ticked.filter(x => READINESS_ITEMS.some(i => i.id === x));
  c.readiness = { at: now, items, ok: items.length === 0, episode: episodeOf(c, 'postpartum')?.id || null };
  return true;
}
/** { ok, why }: may running and impact come back for this recovery? */
export function impactReady(S, now) {
  const c = cardOf(S);
  if (!c?.consent?.plan || !c.stages?.postpartum) return { ok: false, why: 'unknown' };
  const ep = episodeOf(c, 'postpartum')?.id || null, r = c.runOk, rd = c.readiness;
  if (!r || r.episode !== ep) return { ok: false, why: 'no-approval' };
  if (earlyBirth(S, now).early) return { ok: false, why: 'early' }; // an approval never opens running or jumps in the first weeks (independent check, 30 Dec 2026)
  if (now - r.at > RUN_OK_DAYS * 864e5) return { ok: false, why: 'approval-old' };
  if (!rd || rd.episode !== ep || rd.at < r.at || earlyBirth(S, rd.at).early /* ticked in the first weeks: asked again */) return { ok: false, why: 'no-readiness' };
  if (!rd.ok) return { ok: false, why: rd.stoppedAt ? 'stopped' : 'symptoms' };
  return { ok: true, why: 'approved-and-ready' };
}

/** "I'm not having periods" with no stage that explains it: the same doctor advice Cycle gives (js/cycle/doctorchecks.js
 *  noPeriod, 90 days; ACOG CO 651). The card does not ask how long, so the line says it. It never names a cause and
 *  changes no plan. */
export const NO_PERIODS_LINE = 'No period for 3 months or more, and not on hormonal contraception? Please see a doctor.';
export function noPeriodsLine(S) {
  const c = cardOf(S); if (!c?.consent?.plan || c.pattern !== 'noPeriods') return null;
  let ls = {}; try { ls = lifeStage(S); } catch { return null; }
  return ls.pregnant || ls.breastfeeding || ls.postpartum || ['perimenopause', 'menopause', 'postmenopause'].some(k => c.stages?.[k]) ? null : NO_PERIODS_LINE;
}
/** One short line for the Health profile card. */
export function summary(S) {
  const c = cardOf(S), st = cardState(S);
  if (st === 'unasked' || st === 'skipped') return 'Not answered yet.';
  if (st === 'declined') return 'Not saved. Your plan uses general checks only.';
  if (st === 'none') return 'None of these.';
  const label = id => OPTIONS.find(o => o.id === id)?.label.replace(/^I'm |^I've |^My /, '').replace(/^./, x => x.toUpperCase()) || id;
  const names = picksOf(S).map(id => (id === 'menopause' && c.stages.postmenopause ? 'Postmenopause' : label(id)));
  return names.join(', ') + '.';
}
