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

/**
 * One shared decision of who sees what (15 Dec 2026, launch brief §03 role visibility). It keeps four things apart:
 * the capabilities a person chose (profile.also), the active programme, medical restrictions, and history.
 * - Athlete tools: a sport programme, or "Train for a sport" / a Performance sign-up, unless they turned it off later.
 *   profile.optOut[id] = when they turned it off; profile.alsoAt[id] = when they turned it on. A stale 'sport' left in
 *   the profile, an old sign-up area or an old athlete plan never beats a later opt-out.
 * - Rehab: an active rehab plan, rehab picked, or rehab added as an extra. Never from a mention of pain.
 * - Restrictions: kept whenever a rehab plan exists, paused or hidden ones included; hiding never cancels them.
 * - With active rehab, the rehab plan leads and the athlete plan offers no competing Start.
 * - Pain reporting and safety actions: everyone, always.
 * Page visibility is not access control: the server checks its own permissions.
 */
export function eligibility(S = {}, opts = {}) {
  const sec = trainSections(S, opts), p = S.profile || {}, also = p.also || [], out = p.optOut || {}, on = p.alsoAt || {};
  const optedOut = id => +out[id] > 0 && !(+on[id] > +out[id]);
  // A sport programme started after the opt-out counts as opting in again; one from before keeps running (nothing is
  // replaced) but its optional lab tools follow the opt-out.
  const sportProg = sec.kind === 'sport' && !(optedOut('sport') && +out.sport > (+S.program?.start || 0));
  // Training's athlete tools: as before (QK 2026-12-11/12: a sport programme or "Train for a sport"; switching to hybrid
  // or gym takes them away with the old sport plan), now also subject to a later opt-out.
  const athlete = sportProg || (!optedOut('sport') && also.includes('sport'));
  // Who counts as an athlete for the Combine and athlete reports (the old isAthlete): also an athlete sign-up, or an
  // athlete plan with no other programme. The same opt-out applies.
  const athleteAccess = athlete || (!optedOut('sport') && (p.area === 'performance' || (S.program ? !!opts.athleteProgram : !!S.athlete)));
  const rp = S.rehab?.active || null;
  // Rehab on Training: a rehab plan running or rehab picked (QK: "also rehab" in Profile alone adds no Rehab section).
  const rehab = !!rp || sec.kind === 'rehab';
  const restrictions = [...(rp?.restrictions ? [rp.restrictions] : []), ...(Array.isArray(S.rehab?.restrictions) ? S.rehab.restrictions : [])];
  // Nutrition only, or mind and sleep only, with no programme: a quiet first action, no made-up workout.
  const noProgramme = !S.program?.id && !S.hybrid && !(S.plan?.days?.length);
  const quiet = noProgramme && (['calm', 'food'].includes(p.focus) || ['mental', 'nutrition'].includes(p.area));
  return {
    ...sec,
    programParts: sec.programParts && !quiet,
    athlete, sportTools: athlete, athleteAccess,
    rehab, restrictions, restrictionsFirst: !!rp,
    competingStart: false, // with rehab active the approved rehab plan owns Start; without it there is only one plan
    painReport: true,
  };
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
