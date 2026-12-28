// One decision, one explanation (23 Dec 2026 audit, fixes-mind-cycle.md §6).
// Several things can make today lighter: the morning check-in, the daily brain, a comeback ramp, Ramadan, how the last
// sessions felt, a lighter day she chose on Training. They are combined by js/personal.js combine() (lightest weight
// and fewest sets win), which used to join every note into one long paragraph. The member now reads ONE reason: the
// note of the source that set today's weight. If others pointed the same way, one short clause says how many.
// Pure. No thresholds here: the numbers stay with the modules that own them.

/** Which adjustment decides: a hold first, then the lightest load, then the fewest sets. Ties keep list order, and the
 *  list is given most-personal first (her own check-in before the app's own readings). */
export function decider(list) {
  const a = (list || []).filter(Boolean); if (!a.length) return null;
  const rank = x => [x.hold ? 0 : 1, x.load ?? 1, x.setDelta ?? 0];
  return a.reduce((best, x) => { const r = rank(x), b = rank(best); for (let i = 0; i < 3; i++) { if (r[i] < b[i]) return x; if (r[i] > b[i]) return best; } return best; });
}

/** The one line. list: the same adjustments handed to combine(). Returns '' when nothing has a note. */
export function oneReason(list) {
  const a = (list || []).filter(x => x && x.note); if (!a.length) return '';
  const easing = a.filter(x => x.hold || (x.load ?? 1) < 1 || (x.setDelta ?? 0) < 0);
  if (!easing.length) return a[0].note; // nothing eases today: the first note (for example "one more set") stands alone
  const d = decider(easing), others = easing.length - 1;
  return others > 0 ? `${d.note} ${others === 1 ? 'One other sign points the same way' : `${others} other signs point the same way`}, so this is the only change.` : d.note;
}
