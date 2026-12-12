// Which programme Training shows (QK 2026-12-11, after testing on his iPhone): "when someone selects their goal and
// what type of workout they want, only that shows over here, to make it simple."
// One active programme: a gym programme, a sport programme, the hybrid week, or rehab. The most recently chosen one
// wins, so picking a new one replaces the old one on Training. Before this, the hybrid week (S.hybrid) was stored on
// its own and Training only ever drew S.program, so a sport plan picked earlier kept showing.
// Pure, unit tested in tests/trainmode.test.mjs. The other programme types sit behind one quiet "Other programmes"
// fold on Training (index.html #progSwitch).
export const KINDS = ['gym', 'sport', 'hybrid', 'rehab'];

/**
 * The active programme type.
 * S.trainPick = { kind, at } is set when the person picks a programme type (the hybrid week saved, the gym option);
 * S.program.start when a gym or sport programme starts; S.hybrid.startedAt when a hybrid week was first made.
 * athleteProgram: whether S.program is a sport programme (the caller knows the programme library).
 */
export function activeKind(S = {}, { athleteProgram = false } = {}) {
  const progKind = S.program?.id ? (athleteProgram ? 'sport' : 'gym') : null;
  const cands = [];
  const pick = S.trainPick;
  if (pick && KINDS.includes(pick.kind)) {
    // A gym or sport pick means "the programme I have"; hybrid needs a saved week (or a hybrid sign-up, which then
    // asks to build it); rehab needs nothing.
    const k = pick.kind === 'hybrid' ? (S.hybrid || S.profile?.goal === 'hybrid' ? 'hybrid' : null) : (pick.kind === 'gym' || pick.kind === 'sport') ? progKind : 'rehab';
    if (k) cands.push([k, +pick.at || 0, 2]);
  }
  if (S.hybrid) cands.push(['hybrid', +S.hybrid.startedAt || 0, 1]);
  if (progKind) cands.push([progKind, +S.program.start || 0, 0]);
  if (cands.length) return cands.sort((a, b) => b[1] - a[1] || b[2] - a[2])[0][0];
  const p = S.profile || {};
  if (p.goal === 'hybrid') return 'hybrid';
  if (p.area === 'rehab' || S.rehab?.active) return 'rehab';
  if (p.area === 'performance') return 'sport';
  return 'gym';
}

/** What Training shows for that programme. */
export function trainSections(S = {}, opts = {}) {
  const kind = activeKind(S, opts), also = S.profile?.also || [];
  return {
    kind,
    // The gym/sport programme parts (calendar, today's workout, equipment, week): only for a gym or sport programme.
    programParts: kind === 'gym' || kind === 'sport',
    // Sport tools (Combine, 3D lab, Performance lab): a sport programme, or "Train for a sport" chosen in Profile.
    // QK 2026-12-12: "performance lab should be only for athletes": a sport programme (the Performance lab sign-up
    // gets one) or "Train for a sport" in Profile. Nobody else sees it, not even behind a fold; switching to hybrid or
    // gym takes it away with the old sport plan (QK 2026-12-11).
    sportTools: kind === 'sport' || also.includes('sport'),
    // Rehab: only with a rehab plan running, or when rehab is the programme picked.
    rehab: !!S.rehab?.active || kind === 'rehab',
  };
}
