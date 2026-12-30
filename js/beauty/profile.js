// Shared beauty module (skin and hair): the beauty profile kept in the app state at S.beauty.
// Pure functions over the state object; the caller persists. Numbers and answers only: no photos here.
//
// API
//   beauty(S)                       → S.beauty, created if missing: { skin: {...}, hair: {...} }
//   setSkinAnswers(S, answers, suggestion)  saves the quiz answers and the SUGGESTED type ({ type, sensitive, why })
//   chooseSkinType(S, type, sensitive)      the user's own choice; overrides the suggestion everywhere
//   skinType(S)                     → { type, sensitive, source: 'chosen'|'suggested'|null, why }
//   isMinor(S)                      under 18 (age or age band)
//   isPregnant(S)                   pregnant or breastfeeding, said on any screen (js/lifestage.js lifeStage)
//   avoidsProducts(S)               pregnant, breastfeeding or trying: retinoid / pregnancy conflicts blocked
//   setConcerns(S, part, answers)   the escalation answers ("anything worrying?") for 'skin' or 'hair'
//   wipe(S, part)                   deletes that part ('skin' | 'hair')
//   clean(q, v) / answer(questions, profile, id, v) / toggle(...) / missing(questions, profile) / has(profile, id, opt)
//                                   generic one-or-many question sets (hair profile: S.beauty.hair.profile)
import { lifeStage } from '../lifestage.js';
import * as HP from '../health-profile.js';

export function beauty(S) { const b = (S.beauty ||= {}); b.skin ||= {}; b.hair ||= {}; return b; }

export function setSkinAnswers(S, answers, suggestion) {
  const s = beauty(S).skin; s.answers = { ...answers }; s.suggested = suggestion ? { ...suggestion } : null; s.answeredAt = Date.now();
  return s;
}
export function chooseSkinType(S, type, sensitive) { const s = beauty(S).skin; s.chosen = { type, sensitive: !!sensitive, at: Date.now() }; return s; }
export function skinType(S) {
  const s = S.beauty?.skin || {};
  if (s.chosen?.type) return { type: s.chosen.type, sensitive: s.chosen.sensitive, source: 'chosen', why: ['you chose it'] };
  if (s.suggested?.type) return { type: s.suggested.type, sensitive: s.suggested.sensitive, source: 'suggested', why: s.suggested.why || [] };
  return { type: null, sensitive: false, source: null, why: [] };
}
export const isMinor = S => S.profile?.ageBand === 'under18' || (+S.profile?.age > 0 && +S.profile.age < 18);
// One resolver for every screen (13 Dec 2026 review, skin-genetics.md P0): the Skin routine's answer, the Cycle set-up and
// the profile flags all count, so the routine, the ingredient checker and the product checker agree.
export const isPregnant = S => { const l = lifeStage(S); return l.pregnant || l.breastfeeding; };
/** Retinoids and the pregnancy product conflicts are blocked: pregnant, breastfeeding or trying for a baby. */
export const avoidsProducts = S => lifeStage(S).avoidProducts;
/** The life-stage answer as the routine question's value ('pregnant'|'breastfeeding'|'trying'|null). */
export function pregAnswer(S) { const l = lifeStage(S); return l.pregnant ? 'pregnant' : l.breastfeeding ? 'breastfeeding' : l.trying ? 'trying' : null; }
/** Her conditions for the skin checks on this phone, with PMOS and thyroid told only in Cycle (conditionsOf, js/health-profile.js,
 *  comes with the Cycle branch; until it is joined, the health answers alone). Never for anything sent, shared, saved or printed. */
export const conditions = S => (HP.conditionsOf || HP.healthFlagsOf)(S);
/** An open, unsaved answers form follows a pregnancy answer changed on another screen, so saving it never puts the old one back.
 *  told: what every screen said when the form was last drawn. @returns what they say now, to pass in next time. */
export function followPreg(draft, told, S) { const now = routineAnswers(S).preg; if (draft && told !== undefined && now !== told.preg) draft.preg = now; return { preg: now }; }
/** The Skin routine's answers as every screen must read them: her shared skin type filled in, and safety first: pregnant,
 *  trying or breastfeeding told on any other screen replaces an earlier "No" here, with its own word, so breastfeeding is
 *  never shown as pregnant. Never build a routine from the saved answers alone (29 Dec 2026). */
export function routineAnswers(S) {
  const a = { ...(beauty(S).skin.routine?.answers || {}) }, t = skinType(S);
  if (!a.type && t.type) a.type = t.type;
  if (!a.sensitive && t.type) a.sensitive = t.sensitive ? 'yes' : 'no';
  const other = pregAnswer(S); if (other && (!a.preg || a.preg === 'no')) a.preg = other;
  return a;
}
/**
 * The ingredient suggestions (js/skincare.js recommend) for someone trying for a baby, who is not pregnant or
 * breastfeeding: retinoids left out with a neutral note that never says "pregnant". rec is recommend()'s result.
 */
export function forPlanning(rec, S) {
  const l = lifeStage(S); if (!rec || !l.trying || l.pregnant || l.breastfeeding) return rec;
  return { ...rec, ingredients: rec.ingredients.filter(i => !i.retinoid), notes: ['Retinoids (retinol, retinal, tretinoin) are left out because you told the app you are trying for a baby.', ...rec.notes] };
}
/** The product checker for someone trying for a baby (not pregnant or breastfeeding): the retinoid conflict applies to
 *  them too, worded without calling them pregnant. check = js/skincare.js checkIngredients (passed in so this module stays
 *  free of the checker); text and who as for it. Everyone else gets check(text, who) unchanged. */
export function checkForPlanning(check, text, who, S) {
  const res = check(text, who), l = lifeStage(S);
  if (!l.trying || l.pregnant || l.breastfeeding) return res;
  const ret = check(text, { pregnant: true }).flags.find(f => f.group === 'retinoid');
  if (!ret) return res;
  const flag = { ...ret, relevant: true, who: 'trying', why: 'Retinoids are best avoided when trying for a baby.' };
  return { ...res, flags: [flag, ...res.flags.filter(f => f.label !== ret.label)] };
}
export function setConcerns(S, part, answers) { beauty(S)[part].concerns = { ...answers, at: Date.now() }; }
export function wipe(S, part) { if (S.beauty) S.beauty[part] = {}; }

// ---- Question sets (added by the hair feature; skin can reuse them) ----
/** Check one answer against its question. Returns the cleaned value, or null when it is not a valid answer. */
export function clean(question, value) {
  const ids = new Set(question.options.map(o => o.id));
  if (question.type === 'many') { const xs = [...new Set([].concat(value ?? []))].filter(x => ids.has(x)); return xs; }
  return ids.has(value) ? value : null;
}
/** Set one answer on a copy of the profile. Unknown questions and invalid answers leave it unchanged. */
export function answer(questions, profile = {}, id, value, at = Date.now()) {
  const q = questions.find(x => x.id === id); if (!q) return profile;
  const v = clean(q, value); if (v == null) return profile;
  return { ...profile, [id]: v, at };
}
/** Toggle one option of a 'many' question ('none' clears the others, and any other option clears 'none'). */
export function toggle(questions, profile = {}, id, opt, at = Date.now()) {
  const q = questions.find(x => x.id === id); if (!q || q.type !== 'many') return answer(questions, profile, id, opt, at);
  const cur = new Set(profile[id] || []);
  if (cur.has(opt)) cur.delete(opt); else { cur.add(opt); if (opt === 'none') cur.clear(), cur.add('none'); else cur.delete('none'); }
  return answer(questions, profile, id, [...cur], at);
}
/** Questions not answered yet (a 'many' question counts as answered once anything is ticked). */
export const missing = (questions, profile = {}) => questions.filter(q => (q.type === 'many' ? !(profile[q.id] || []).length : profile[q.id] == null)).map(q => q.id);
/** Does the answer to question id include option opt? */
export const has = (profile = {}, id, opt) => [].concat(profile[id] ?? []).includes(opt);
