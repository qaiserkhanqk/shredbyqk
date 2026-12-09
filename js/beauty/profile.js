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
