// Saved blood results by organ (six-month Twin brief, section 2, 27 Dec 2026). Pure. The one source for the text list
// (js/organ-list-ui.js) and the fold inside the 3D viewer, so both always say the same thing.
//   • Only the member's own confirmed results, each with its lasting ID. Removing or correcting one changes it everywhere.
//   • One result can relate to several organs. It is listed under each, says so, and is one saved result, never two.
//   • No organ score, colour, age or "healthy". Nothing saved means nothing is known.
//   • Two results are compared only when the units match and both numbers are exact; otherwise the reason is given.
import { ORGAN_ASSETS, ORGAN_FLAGS, RESULT_LINKS, canShow, savedOrganEntries } from './organs.js';
import { marker, show } from './bloods.js';
import { bloodRecord, correctionsOf } from './health-record.js';

/** Why each test is listed under its organs. For reviewers: never shown to a member. No clinician has reviewed it yet. */
export const EVIDENCE_VERSION = 'organ-links-1';
const SRC = p => `MedlinePlus Medical Tests, https://medlineplus.gov/lab-tests/${p}/ (page checked 27 Dec 2026)`;
export const EVIDENCE = Object.freeze(Object.fromEntries(Object.entries({ alt: 'alt-blood-test', hba1c: 'hemoglobin-a1c-hba1c-test', egfr: 'glomerular-filtration-rate-gfr-test', creat: 'creatinine-test', tsh: 'tsh-thyroid-stimulating-hormone-test', ldl: 'cholesterol-levels', hdl: 'cholesterol-levels', glucose: 'blood-glucose-test' })
  .map(([id, p]) => [id, Object.freeze({ version: EVIDENCE_VERSION, source: SRC(p), organs: RESULT_LINKS[id].organs, wording: RESULT_LINKS[id].why, reviewer: null, status: 'pending clinical review' })])));

/** The organs on the text list. does: what it does, in one line, for organs with and without a 3D model. */
export const ORGANS = Object.freeze([
  { id: 'heart', does: 'Pumps blood around your body.' }, { id: 'arteries', does: 'Carry blood from your heart.' }, { id: 'liver', does: 'Processes food, medicines and waste.' },
  { id: 'kidneys', does: 'Filter your blood and make urine.' }, { id: 'pancreas', does: 'Makes insulin and digestive juices.' }, { id: 'muscle', does: 'Moves you and stores fuel.' },
  { id: 'thyroid', does: 'Helps set how fast your body uses energy.' }, { id: 'brain', does: 'Runs movement, thought and sleep.' },
].map(o => Object.freeze({ ...o, name: ORGAN_ASSETS[o.id].name, linked: Object.values(RESULT_LINKS).some(l => l.organs.includes(o.id)) })));

/** The saved lab limits in the result's own unit (28 Dec 2026: they were shown in the stored one). */
const limits = (g, id, unit) => { const m = marker(id), f = x => (x == null ? null : show(m, unit, x)); return g && m ? { ...g, lo: f(g.lo), hi: f(g.hi) } : g; };
/** Are two points of one test comparable? '' when they are, else the reason. */
const cannot = (a, b) => (a.q || b.q ? 'inexact' : a.unit !== b.unit ? 'unit' : a.date === b.date ? 'same-day' : '');
/**
 * One organ: { id, name, does, model, linked, tests }. Each test: { id, name, also: [other organ names], points (newest
 * first), direction: 'up' | 'down' | 'same' | null, why: reason it is not compared | '' }.
 * A point: { resultId, value, unit, q, date, time, source, range, corrections }.
 */
export function organResults(organ, S, { now = Date.now(), flags = ORGAN_FLAGS } = {}) {
  const o = ORGANS.find(x => x.id === organ); if (!o || !flags?.organViews) return null;
  const log = S?.longevity?.bloods, by = new Map();
  for (const { entry, row } of savedOrganEntries(organ, log, { now })) {
    const r = bloodRecord(entry, { S, log }); if (!r) continue;
    const point = Object.freeze({ resultId: entry.resultId || null, value: row.value, unit: row.unit, q: row.q, date: row.date, time: r.time, at: entry.at, source: row.source, range: limits(r.units.range, entry.id, row.unit), corrections: correctionsOf(entry, log) });
    if (!by.has(entry.id)) by.set(entry.id, []); by.get(entry.id).push(point);
  }
  const tests = [...by].map(([id, xs]) => {
    const points = xs.sort((a, b) => b.at - a.at || String(b.time || '').localeCompare(String(a.time || '')) || String(b.resultId).localeCompare(String(a.resultId))), [x, y] = points, why = y ? cannot(x, y) : '';
    return { id, name: savedName(id, S, log), also: RESULT_LINKS[id].organs.filter(k => k !== organ).map(k => ORGAN_ASSETS[k].name), points, direction: !y || why ? null : x.value > y.value ? 'up' : x.value < y.value ? 'down' : 'same', why };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return { id: o.id, name: o.name, does: o.does, model: canShow(organ, flags) && organ !== 'muscle', linked: o.linked, tests };
}
const savedName = (id, S, log) => bloodRecord({ ...(log || []).find(e => e?.id === id) }, { S, log })?.name || id;
/** How many separate saved results the whole list stands on: each lasting ID once, however many organs it is under. */
export const savedCount = (S, o) => new Set(ORGANS.flatMap(x => organResults(x.id, S, o)?.tests || []).flatMap(t => t.points.map(p => p.resultId || `${t.id}|${p.at}`))).size;
