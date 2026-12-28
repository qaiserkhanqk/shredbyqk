// The shared health record (QK one-phone brief §5, 22 Dec 2026): one description of a saved result that the body map,
// trends, the per-sample report and summaries can all read, so each says the same thing about where a number came from.
// Every record carries: source, date, method, units, quality, consent, verification and correction history.
// Pure. Inclusion is js/bloods.js usableLog (live, confirmed by the person, not demo, not in an unresolved conflict):
// the same rule the calculations, coaching signals and reports already use. Nothing here invents a field: what was not
// recorded is null and described as not recorded.
import { marker, shown, usableLog, isLive, isConfirmed, conflictsIn, validEntry, isFuture } from './bloods.js';

const dayOf = at => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const RECORD_FIELDS = Object.freeze(['source', 'date', 'method', 'units', 'quality', 'consent', 'verification', 'corrections']);

/** Every earlier version of this result that it replaced (oldest first): what it was, when it was changed and why. */
export function correctionsOf(e, log = []) {
  // js/bloods.js correctEntry: the replaced entry is kept with `superseded` (when it was replaced) and the new one
  // carries `corrects` (the replaced entry's sample time). Removed-by-conflict entries carry supersededWhy too.
  const out = [], seen = new Set(); let cur = e;
  const line = old => { const v = shown(old); return { value: v.value, unit: v.unit, q: old.q || '', date: dayOf(old.at), why: old.supersededWhy || 'corrected', changedAt: typeof old.superseded === 'number' ? old.superseded : null }; };
  while (cur && cur.corrects != null) {
    const old = log.find(x => x && !seen.has(x) && x.superseded && x !== cur && (cur.correctsId ? x.resultId === cur.correctsId : x.id === cur.id && x.at === cur.corrects)); if (!old) break;
    seen.add(old); out.unshift(line(old)); cur = old;
  }
  // The value not chosen when two disagreed for one sample is history of the one that was kept.
  for (const old of log) if (old && !seen.has(old) && old !== e && old.superseded && old.supersededWhy && old.supersededWhy !== 'corrected' && old.id === e.id && (old.draw || '') === (e.draw || '') && dayOf(old.at) === dayOf(e.at)) out.push(line(old));
  return out;
}
/** One saved blood result as a shared record. `S` supplies consent (sharing choices); `log` the correction history. */
export function bloodRecord(e, { S = null, log = [] } = {}) {
  const m = marker(e?.id); if (!m || !e) return null;
  const v = shown(e), typed = e.via === 'typed', report = e.via === 'report';
  const quality = [];
  if (e.q) quality.push(`printed as "${e.q}${v.value}", so the exact number is not known`);
  if (e.lo == null && e.hi == null) quality.push('no lab range saved');
  if (!e.draw) quality.push('time of the sample not recorded');
  if (e.edited || e.corrects) quality.push('corrected by you');
  return {
    kind: 'blood', id: e.id, name: m.name, at: e.at, date: dayOf(e.at), time: e.drawTime || null, sample: e.draw || null, specimen: e.specimen || null,
    value: v.value, q: e.q || '', si: e.si,
    source: { via: e.via || null, text: report ? 'Lab report you added' : typed ? 'Typed in by you' : 'How it was entered was not recorded', report: e.src?.report || null, printed: e.src?.line || null, page: e.src?.page ?? null, column: e.src?.column?.name || null, dateLine: e.src?.dateLine || null },
    method: { text: report ? 'Read from the report on this phone, then checked by you line by line' : typed ? 'Entered by hand' : 'Not recorded', assay: null }, // the lab's assay method is not captured: never guessed
    units: { shown: v.unit, original: e.unit || null, si: m.si || m.units?.[0] || null, range: e.lo != null || e.hi != null ? { lo: e.lo ?? null, hi: e.hi ?? null, from: 'your lab' } : null },
    quality: { ok: validEntry(e), exact: !e.q, notes: quality },
    consent: { coach: S?.profile?.shareBloods === true, coachSince: S?.profile?.shareBloods === true ? S.profile.shareBloodsAt ?? null : null, analytics: false, leaderboard: false, documentKept: false },
    verification: { byYou: isConfirmed(e) && !e.auto, clinician: e.clinicianReviewed === true, text: `${isConfirmed(e) ? (e.auto ? 'Read by the app' : 'Confirmed by you') : 'Not confirmed by you'} · ${e.clinicianReviewed === true ? 'Reviewed by a clinician' : 'Not reviewed by a clinician'}` },
    corrections: correctionsOf(e, log),
  };
}
/** All real results as shared records, oldest first. The one list the body map history, trends and summaries read. */
export function bloodRecords(S) {
  const log = S?.longevity?.bloods || [];
  return usableLog(log).map(e => bloodRecord(e, { S, log })).filter(Boolean).sort((a, b) => a.at - b.at);
}
/** What is saved but NOT in the record, with the reason: so a screen can say why something is missing instead of hiding it. */
export function heldBack(S) {
  const log = S?.longevity?.bloods || [], inConflict = new Set(conflictsIn(log).flatMap(c => c.entries || []));
  return log.filter(e => e && marker(e.id) && !e.superseded && !e.deletedAt && !e.deleted).map(e => (e.demo ? { e, why: 'demo' } : !isConfirmed(e) ? { e, why: 'unconfirmed' } : isFuture(e) ? { e, why: 'future' } : inConflict.has(e) ? { e, why: 'conflict' } : null)).filter(Boolean)
    .map(x => ({ id: x.e.id, name: marker(x.e.id).name, date: dayOf(x.e.at), why: x.why }));
}
/** History of one test from the shared record: dated values (oldest first) and the plain direction of the last change. */
export function historyOf(records, id) {
  const xs = records.filter(r => r.id === id), last = xs[xs.length - 1], prev = xs[xs.length - 2];
  let direction = null;
  if (last && prev) direction = last.q || prev.q ? 'not comparable' : last.units.shown !== prev.units.shown ? 'not comparable' : last.value > prev.value ? 'up' : last.value < prev.value ? 'down' : 'no change';
  return { id, name: xs[0]?.name || marker(id)?.name || id, points: xs, direction };
}
