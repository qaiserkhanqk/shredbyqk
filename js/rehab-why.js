// "Why this exercise": one plain line per exercise, built only from what the programme already holds
// (five-star build-out, rehab, 22 Dec 2026).
//
// Hinge, Sword and Kaia tell the member why each exercise is in today's list. Shred's list showed a name and a dose.
// This file writes NOTHING new about any exercise. Each part of the line is a field the reviewed programme or the
// exercise library already has, and `sources` says which, so a reviewer can trace every word:
//   'phase'   the phase's own name and goal (js/rehab.js CONDITIONS, written with the programme)
//   'muscles' the library's muscle list for the exercise (js/library.js)
//   'range'   the reason the range rules already give for a swap or a note (js/rehab-range.js adaptExercises)
//   'surgeon' the surgeon's bend limit a clinician entered (plan.restrictions.fields.flexionLimitDeg)
//   'flare'   the phase's own lighter list is in use today (js/rehab.js phaseExercises flare)
//   'class'   the class programme's circuit and level (js/rehab.js classState)
// It makes no claim about what the exercise will do for the condition, and no promise. If a field is missing the part
// is left out; with nothing to say it returns null and the row shows no line.
// Pure: no DOM, no storage. Tested by tests/rehab-why.test.mjs.
const list = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const stop = s => { const t = String(s || '').trim(); return !t ? '' : /[.!?]$/.test(t) ? t : `${t}.`; };

/**
 * ex: { id, name, muscles } (a library entry). ctx: { phase: { name, goal }, phaseNo, change, limitDeg, flare, cls }.
 * change: the adaptExercises change whose result is this exercise ({ kind: 'swap', to: id } or { kind: 'note', from: id }).
 * Returns { text, parts: [{ source, text }], sources } or null.
 */
export function whyLine(ex, ctx = {}) {
  if (!ex) return null;
  const parts = [];
  const muscles = (ex.muscles || []).map(m => String(m).toLowerCase()).filter(Boolean);
  if (muscles.length) parts.push({ source: 'muscles', text: `Works your ${list(muscles)}.` });
  if (ctx.cls) parts.push({ source: 'class', text: `Part of this session's circuit, level ${ctx.cls.level}.` });
  else if (ctx.phase?.goal) parts.push({ source: 'phase', text: `This phase${ctx.phaseNo ? ` (${ctx.phaseNo}, ${ctx.phase.name})` : ''} is for: ${stop(String(ctx.phase.goal).replace(/^./, c => c.toLowerCase()))}` });
  if (ctx.flare) parts.push({ source: 'flare', text: 'This is the lighter list for a flare day.' });
  const c = ctx.change;
  if (c && c.why && ((c.kind === 'swap' && c.to === ex.id) || (c.kind === 'note' && c.from === ex.id))) parts.push({ source: 'range', text: c.kind === 'swap' ? `Chosen for your range: ${stop(c.why)}` : `Set for your range: ${stop(c.why)}` });
  if (ctx.limitDeg && /bend the knee no further/.test(String(ctx.dose || ''))) parts.push({ source: 'surgeon', text: `Your surgeon's bend limit (${ctx.limitDeg}°) is applied.` });
  if (!parts.length) return null;
  return { text: parts.map(p => p.text).join(' '), parts, sources: [...new Set(parts.map(p => p.source))] };
}

/** Lines for a whole list ([[id, dose]]), keyed by exercise id. lib: the exercise library (id → entry). */
export function whyLines(rows, lib, ctx = {}) {
  const out = {};
  for (const [id, dose] of rows || []) {
    const change = (ctx.changes || []).find(c => (c.kind === 'swap' && c.to === id) || (c.kind === 'note' && c.from === id)) || null;
    const w = whyLine(lib?.[id], { ...ctx, change, dose });
    if (w) out[id] = w;
  }
  return out;
}
