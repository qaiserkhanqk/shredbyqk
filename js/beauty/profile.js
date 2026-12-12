// Shared beauty module (skin and hair): the beauty profile kept in the app state at S.beauty.
// Pure functions over the state object; the caller persists. Numbers and answers only: no photos here.
//
// API
//   beauty(S)                       → S.beauty, created if missing: { skin: {...}, hair: {...} }
//   setSkinAnswers(S, answers, suggestion)  saves the quiz answers and the SUGGESTED type ({ type, sensitive, why })
//   chooseSkinType(S, type, sensitive)      the user's own choice; overrides the suggestion everywhere
//   skinType(S)                     → { type, sensitive, source: 'chosen'|'suggested'|null, why }
//   isMinor(S)                      under 18 (age or age band)
//   isPregnant(S)                   pregnancy or breastfeeding flagged in the profile (healthFlags / pregnant)
//   setConcerns(S, part, answers)   the escalation answers ("anything worrying?") for 'skin' or 'hair'
//   wipe(S, part)                   deletes that part ('skin' | 'hair')
//   clean(q, v) / answer(questions, profile, id, v) / toggle(...) / missing(questions, profile) / has(profile, id, opt)
//                                   generic one-or-many question sets (hair profile: S.beauty.hair.profile)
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
export const isPregnant = S => (S.profile?.healthFlags || []).some(f => /pregnan|breastfeed/i.test(f)) || S.profile?.pregnant === true || S.beauty?.pregnant === true;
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
