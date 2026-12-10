// One jump record (optimise pass 2026-12-10). "Test how you move › Jump" saved to S.jumps and the Athlete Combine's
// countermovement jump saved to S.combine.results/history, so a Combine jump never counted towards today's jump
// readiness (Home) and a jump test never showed in the Combine. Now S.jumps is the one list both write to, and the
// Combine's latest jump is read from it. mergeJumps also moves old Combine jumps into S.jumps once: nothing is lost.

const SAME = 2000; // two records within 2 s are the same jump

/** Add one jump to S.jumps (sorted, no duplicates). source: 'test' | 'combine' | 'lab'. */
export function addJump(S, { at = Date.now(), cm, source = 'test', ...rest }) {
  if (!(cm > 0)) return null;
  S.jumps = Array.isArray(S.jumps) ? S.jumps : [];
  const dup = S.jumps.find(j => Math.abs(j.at - at) < SAME);
  if (dup) return dup;
  const j = { at, cm: Math.round(cm * 10) / 10, source, ...rest };
  S.jumps.push(j); S.jumps.sort((a, b) => a.at - b.at);
  return j;
}

/** Bring the two lists together: every Combine jump is in S.jumps, and the Combine's result and history show the
 *  latest jump from S.jumps. Returns true when anything changed (so the caller saves). */
export function mergeJumps(S) {
  let changed = false;
  const c = S.combine;
  S.jumps = Array.isArray(S.jumps) ? S.jumps : [];
  if (c) {
    for (const h of c.history?.cmj || []) {
      if (!(h?.v > 0) || !(h.at > 0)) continue;
      if (!S.jumps.some(j => Math.abs(j.at - h.at) < SAME)) { addJump(S, { at: h.at, cm: h.v, source: h.lab ? 'lab' : 'combine' }); changed = true; }
    }
    const last = S.jumps.at(-1);
    if (last) {
      c.results ||= {}; c.history ||= {};
      const cur = c.results.cmj, curAt = cur?.at || (c.history.cmj || []).filter(h => h.v === cur?.value).at(-1)?.at || 0;
      if (!cur || last.at > curAt + SAME) { c.results.cmj = { value: last.cm, at: last.at }; changed = true; }
      const hist = (c.history.cmj ||= []);
      for (const j of S.jumps) if (!hist.some(h => Math.abs(h.at - j.at) < SAME)) { hist.push({ at: j.at, v: j.cm, ...(j.source === 'lab' && { lab: true }) }); changed = true; }
      hist.sort((a, b) => a.at - b.at);
    }
  }
  return changed;
}
