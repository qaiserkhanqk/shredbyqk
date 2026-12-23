// The health question (audit fixes, 23 Dec 2026; QK: "medical condition should be a question in the sign up").
// "Do you have any medical conditions or take regular medicines?" is asked once in sign-up (short and full path) and
// can be changed any time in Me → Health profile. Pure logic: no DOM, storage or clock (pass `now`).
// The screens are in js/health-intake-ui.js. Tested in tests/health-intake.test.mjs.
//
// Where the answer goes (so every reader that existed before keeps working, and js/health-profile.js reads it all):
//   S.profile.healthFlags        every ticked id (CONDITIONS), plus the older umbrella id "heart" for bp / cardiac
//   S.food.supp.flags            the ids the Food supplement screen already knew (pmos, pregnant, kidney, thyroid,
//                                liver, heart, meds); its own ticks (vegetarian, mostly indoors) are left alone
//   S.profile.meds               the medicines, in the person's own words (also sets the "meds" flag)
//   S.food.supp.confirmedNone    true ONLY for an explicit "None" (js/supplements.js doseGate needs exactly that)
//   S.profile.healthConfirmedNone  the same, for the readers that look in the profile
//   S.profile.healthAsk          { state: 'answered' | 'skipped', at, n } — a skip is "not answered", never "none"
// Health data stays on this phone: js/sync.js sends none of it (tests/privacy-payloads.test.mjs).
//
// Rules here are safety defaults, not clinical prescriptions:
//   [J] a skip is asked about once more, later, on Home (js/laterq.js), then never again; it stays in Me.
//   [J] "None" clears the ticks this question manages and the medicine ticks under Home settings: it is the person's
//       own explicit answer. Anything declared again later switches "None" off at once.
//   [J] with a declared condition the app adds no extra training by itself (cautious(), read by js/learn-guard.js).
import { CONDITIONS, healthFlagsOf } from './health-profile.js';

/** Ids the Food supplement screen stores too (js/supplements.js FLAGS). */
export const SUPP_MIRROR = Object.freeze(['pmos', 'pregnant', 'kidney', 'thyroid', 'liver', 'heart', 'meds']);
const UMBRELLA = Object.freeze({ bp: 'heart', cardiac: 'heart' }); // the older single "heart or blood pressure" tick
const FOLLOW = CONDITIONS.filter(c => c.under); // follow-up chips: shown when their parent chip is ticked (js/health-profile.js)
const ASK_IDS = CONDITIONS.filter(c => c.ask || c.under).map(c => c.id);
/** Follow-up chips for the ticked ids, in list order. */
export const followUpsFor = ids => { const on = new Set(ids); return FOLLOW.filter(c => on.has(c.under)); };
/** Every id this question manages (its chips, the umbrella id and the medicine flag). */
export const MANAGED = Object.freeze([...ASK_IDS, 'heart', 'meds']);
export const MEDS_MAX = 200;
const clean = t => String(t ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MEDS_MAX);
const medsText = p => (typeof p?.meds === 'string' ? p.meds.trim() : Array.isArray(p?.meds) ? p.meds.filter(Boolean).join(', ') : '');

/** The chips to show this person. Pregnancy only for an adult who did not answer "Man"; PCOS not for a man.
 *  Under 18 the pregnancy chip is not shown (the under-18 rules are unchanged; a doctor or midwife leads there). */
export function chipsFor(profile = {}) {
  const man = profile.gender === 'man' || (!profile.gender && profile.sex === 'male' && profile.sexGiven === true);
  const adult = +profile.age >= 18 || (!(+profile.age > 0) && profile.ageBand === '18+');
  // 23 Dec 2026 (female brief): the single chip "Pregnant or breastfeeding" is no longer offered. Adults answer the
  // "Cycle & life stage" card instead (js/lifestage-card.js), which keeps pregnancy, breastfeeding and recovery apart.
  // A tick made before still shows and still protects (js/health-intake-ui.js draws ticked ids that are not offered).
  return CONDITIONS.filter(c => c.ask && c.id !== 'pregnant' && !(c.women && man) && !(c.adult && !adult));
}

/** The chips that read as ticked now, from every place a flag can live. An older lone "heart" tick shows as Heart condition. */
export function picksOf(S) {
  const f = healthFlagsOf(S), out = ASK_IDS.filter(id => f.has(id));
  if (f.has('heart') && !f.has('bp') && !f.has('cardiac')) out.push('cardiac');
  return out;
}
/** The medicines text on file. */
export const medsOf = S => medsText(S?.profile);

/** 'declared' | 'none' | 'skipped' | 'unasked'. Unanswered is never "none". */
export function answerState(S) {
  const p = S?.profile || {}, f = healthFlagsOf(S);
  if ([...f].some(id => MANAGED.includes(id)) || Object.values(p.health || {}).some(v => v === true || (typeof v === 'string' ? !/^(|no|false|none|0)$/i.test(v.trim()) : !!v))) return 'declared';
  if (p.healthConfirmedNone === true || S?.food?.supp?.confirmedNone === true) return 'none';
  return p.healthAsk?.state === 'skipped' ? 'skipped' : 'unasked';
}
/** Should Home ask once more? Not answered, and put off fewer than two times in all. */
export const needsAsk = S => ['skipped', 'unasked'].includes(answerState(S)) && (S?.profile?.healthAsk?.n || 0) < 2;

/**
 * Save an answer. a = { ids: [condition ids], meds: 'text', none: boolean }.
 * "none" wins only when nothing is ticked and no medicine is typed (a tick beside "None" is a tick).
 */
export function applyAnswer(S, { ids = [], meds = '', none = false } = {}, now) {
  const p = (S.profile ||= {}), supp = ((S.food ||= {}).supp ||= { flags: [] });
  const picked = new Set(ids.filter(id => ASK_IDS.includes(id))), text = clean(meds), hadText = !!medsText(p);
  for (const c of FOLLOW) if (picked.has(c.id)) picked.add(c.under); // a follow-up always carries its parent (Insulin means Diabetes); the screen drops follow-ups when the parent is un-ticked
  const before = new Set([...(p.healthFlags || []), ...(supp.flags || [])].map(x => (x === 'pcos' ? 'pmos' : x)));
  const sayNone = !!none && !picked.size && !text;
  const out = new Set(picked);
  for (const id of picked) if (UMBRELLA[id]) out.add(UMBRELLA[id]);
  // The medicine flag: typed text sets it. It is taken away only by "None" or by clearing text they typed before; a
  // lone tick made on the Food screen stays (this screen never weakens it without being told).
  if (text || (!sayNone && before.has('meds') && !hadText)) out.add('meds');
  if (sayNone) { out.clear(); p.health = {}; }
  const keep = list => (list || []).map(x => (x === 'pcos' ? 'pmos' : x)).filter(x => !MANAGED.includes(x));
  p.healthFlags = [...new Set([...keep(p.healthFlags), ...out])];
  supp.flags = [...new Set([...keep(supp.flags), ...[...out].filter(x => SUPP_MIRROR.includes(x))])];
  p.meds = sayNone ? '' : text;
  const declared = answerState({ profile: { ...p, healthConfirmedNone: false }, food: { supp: { ...supp, confirmedNone: false } } }) === 'declared';
  if (sayNone && !declared) { supp.confirmedNone = true; supp.confirmedNoneAt = now; p.healthConfirmedNone = true; }
  else { supp.confirmedNone = false; delete supp.confirmedNoneAt; p.healthConfirmedNone = false; }
  p.healthAsk = { state: sayNone || declared ? 'answered' : 'skipped', at: now, n: p.healthAsk?.n || 0 };
  // Saved with nothing ticked and "None" not chosen: that is still "not answered".
  if (p.healthAsk.state === 'skipped') p.healthAsk.n += 1;
  return answerState(S);
}
/** "Skip for now" or "Not now": recorded as not answered. Never touches a flag or "None". */
export function skip(S, now) {
  const p = (S.profile ||= {});
  if (answerState(S) === 'declared' || answerState(S) === 'none') return answerState(S);
  p.healthAsk = { state: 'skipped', at: now, n: (p.healthAsk?.n || 0) + 1 };
  return 'skipped';
}

/** Thin hook for the Food supplement screen (js/food.js): after a tick there, keep the profile's list in step.
 *  Un-ticking "Heart or blood pressure" there also drops this question's two finer ids for it. */
export function mirrorFromSupp(profileFlags = [], suppFlags = []) {
  const s = new Set(suppFlags.map(x => (x === 'pcos' ? 'pmos' : x)));
  const keep = (profileFlags || []).filter(x => !SUPP_MIRROR.includes(x) && (s.has('heart') || !UMBRELLA[x]));
  return [...new Set([...keep, ...SUPP_MIRROR.filter(x => s.has(x))])];
}
/** After any declaration is added outside this screen, "None" can no longer stand. Returns true when it changed S. */
export function dropNoneIfDeclared(S) {
  const p = S?.profile, supp = S?.food?.supp; if (!p) return false;
  const declared = answerState({ profile: { ...p, healthConfirmedNone: false }, food: { supp: { ...(supp || {}), confirmedNone: false } } }) === 'declared';
  if (!declared || !(p.healthConfirmedNone === true || supp?.confirmedNone === true)) return false;
  p.healthConfirmedNone = false; if (supp) { supp.confirmedNone = false; delete supp.confirmedNoneAt; }
  return true;
}

/** One short line for the Health profile card. */
export function summary(S) {
  const st = answerState(S), label = id => CONDITIONS.find(c => c.id === id)?.label || id;
  if (st === 'unasked' || st === 'skipped') return 'Not answered yet.';
  if (st === 'none') return 'No conditions, no regular medicines.';
  const names = picksOf(S).map(label), m = medsOf(S), parts = [];
  if (names.length) parts.push(names.join(', '));
  if (m) parts.push(`Medicines: ${m}`); else if (healthFlagsOf(S).has('meds') || Object.entries(S?.profile?.health || {}).some(([k, v]) => v && k !== 'pregnant')) parts.push('A regular medicine');
  return (parts.join('. ') || 'Something declared on another screen') + '.';
}

/** Conditions for which the app adds no training load by itself [J] (see js/learn-guard.js). Joint problems are worked
 *  around exercise by exercise ("Anything hurting?"), so they are not on this list. */
export const CAUTIOUS = Object.freeze(['diabetes', 'bp', 'cardiac', 'heart', 'kidney', 'asthma', 'anaemia', 'pregnant', 'liver', 'thyroid', 'other', 'meds', 'osteoporosis', 'jointReplacement', 'insulin', 'sulfonylurea']);
export function cautious(S) {
  const f = healthFlagsOf(S);
  return CAUTIOUS.some(id => f.has(id)) || Object.keys(S?.profile?.health || {}).some(k => f.has(k)); // f already ignores a written 'no'
}
/** The plan screen's one line about what the health answer changed (or null). */
export function planLine(S) {
  if (cautious(S)) return 'Because of your health answers, the app starts steady and adds no extra sets by itself.';
  return null;
}
