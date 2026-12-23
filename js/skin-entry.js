// One private entry for skin and hair (master brief 23 Dec 2026, section 08 B and D, journeys 09 and 10).
// Pure model: no DOM, storage or clock. The screen is js/skin-entry-ui.js. Tested in tests/skin-entry.test.mjs.
//
// - Four choices, each opening the screen that ALREADY does that job. Nothing here is a second scanner or routine.
// - A manual path beside the camera: pick a concern first, add a note if you want, save. No photo is needed.
// - A concern here is the member's own REPORT. Nothing is measured, named or worked out from it.
// - A follow-up question is asked only when the answer changes the next action, and it can only add care: a "yes"
//   makes the next action "see a doctor or dermatologist". [J] our judgement; the reviewed list is js/skin-escalation.js.
// - Reports live in S.skinHair.reports on this phone. They are never in the coach sync or the coach feed
//   (js/owner.js PERSONAL, tests/privacy-payloads.test.mjs).
import { inconclusiveLine } from './skin-escalation.js';
import { recordLine } from './condition-alias.js';

export const TITLE = 'Skin and hair';
export const PRIVATE_LINE = 'Private. Your notes and photos stay on this phone.';
export const CHOICES = Object.freeze([
  { id: 'skin', label: 'Check my skin', sub: 'A guided face photo, read on this phone', go: 'skincheck' },
  { id: 'hair', label: 'Check my hair', sub: 'Comb count, self-checks and scalp photos', go: 'hair' },
  { id: 'routine', label: 'My routine', sub: 'Morning and evening steps and your products', go: 'skinroutine' },
  { id: 'compare', label: 'Compare progress', sub: 'Two photos of the same view, side by side', go: null },
].map(Object.freeze));
export const MANUAL_LABEL = 'Log without a photo';

/* ---------- Reported concerns (section 08 D). sense: what the member feels, sees, or does. ---------- */
const C = (id, label, sense, next, ask = null) => Object.freeze({ id, label, sense, next, ask });
export const CONCERNS = Object.freeze({
  skin: Object.freeze([
    C('dryness', 'Dryness', 'feel', 'routine'), C('oiliness', 'Oiliness', 'see', 'routine'), C('combination', 'Combination skin', 'see', 'routine'),
    C('sensitivity', 'Sensitivity', 'feel', 'routine'), C('acne', 'Acne', 'see', 'routine'), C('spots', 'Visible spots', 'see', 'routine'),
    C('postAcne', 'Marks left after acne', 'see', 'routine'), C('pigmentation', 'Dark patches', 'see', 'routine'), C('uneven', 'Uneven tone', 'see', 'routine'),
    C('redness', 'Redness', 'see', 'routine'), C('texture', 'Rough texture', 'see', 'routine'), C('lines', 'Fine lines', 'see', 'routine'),
    C('sun', 'Sun exposure', 'do', 'routine'), C('irritation', 'Irritation I can see', 'see', 'skin', 'worse'), C('marks', 'A mark or mole', 'see', 'skin', 'changing'),
    C('body', 'Body skin care', 'do', 'routine'), C('facialHair', 'Unwanted facial hair', 'see', 'skin'), C('shaving', 'Shaving bumps', 'see', 'routine'),
    C('ingrown', 'Ingrown hair', 'see', 'routine'),
  ]),
  hair: Object.freeze([
    C('shedding', 'Shedding', 'see', 'hair', 'sudden'), C('breakage', 'Breakage', 'see', 'hair'), C('thinning', 'Thinning', 'see', 'hair', 'sudden'),
    C('scalpDiscomfort', 'Scalp discomfort', 'feel', 'hair', 'worse'), C('flakes', 'Flakes', 'see', 'hair'), C('productUse', 'Products I use', 'do', 'hair'),
    C('colouring', 'Colouring', 'do', 'hair'), C('traction', 'Tight styles', 'do', 'hair'), C('heat', 'Heat styling', 'do', 'hair'),
    C('wash', 'Wash routine', 'do', 'hair'), C('protective', 'Protective styles', 'do', 'hair'),
  ]),
  // The section 08 E example: a member who also wants to note her periods. A report only; the cycle diary stays its own tool.
  cycle: Object.freeze([C('irregularPeriods', 'Irregular periods', 'feel', 'cycle')]),
});
export const AREAS = Object.freeze([{ id: 'skin', label: 'Skin' }, { id: 'hair', label: 'Hair and scalp' }, { id: 'cycle', label: 'Periods' }]);
export const SENSE_WORDS = Object.freeze({ feel: 'Something you feel', see: 'Something you can see', do: 'Something you do' });
const ALL = Object.freeze(Object.values(CONCERNS).flat());
export const concernOf = id => ALL.find(c => c.id === id) || null;
export const areaOf = id => Object.keys(CONCERNS).find(a => CONCERNS[a].some(c => c.id === id)) || null;

/** Follow-up questions. Each is asked only for a concern that names it, and only a "yes" changes the next action. */
export const FOLLOW_UPS = Object.freeze({
  changing: 'Has it changed in size, shape or colour, or does it bleed?',
  sudden: 'Did it start suddenly, or is hair missing in patches?',
  worse: 'Is it painful, spreading or getting worse fast?',
});
/** The questions to ask for these concerns: none unless one of them can change the next action. */
export const followUpsFor = ids => [...new Set((ids || []).map(id => concernOf(id)?.ask).filter(Boolean))].map(id => ({ id, q: FOLLOW_UPS[id] }));

export const NEXT = Object.freeze({
  doctor: { id: 'doctor', label: 'See a doctor or dermatologist', go: null, text: 'Please show this to a doctor or dermatologist. This app cannot check it.' },
  routine: { id: 'routine', label: 'Open my routine', go: 'skinroutine' },
  skin: { id: 'skin', label: 'Open my skin log', go: 'skin' },
  hair: { id: 'hair', label: 'Open my hair page', go: 'hair' },
  cycle: { id: 'cycle', label: 'Open my cycle diary', go: 'cycle' },
});
/** ONE next action. A "yes" to any follow-up wins; otherwise the first chosen concern decides. */
export function nextAction(ids = [], answers = {}) {
  if (followUpsFor(ids).some(f => answers?.[f.id] === true)) return NEXT.doctor;
  return NEXT[concernOf(ids[0])?.next] || NEXT.skin;
}

/* ---------- Telling the cycle diary (QK, 23 Dec 2026) ----------
   QK: "the intelligence should understand this": a woman who reports irregular periods here must not have a cycle diary
   that still reads her cycles as regular. Nothing is copied silently (cycle answers live behind Cycle's own consent):
   the saved screen OFFERS to tell the diary, and only her tap passes on one answer, "Your cycle is usually: Irregular".
   The diary then applies its own existing rule for irregular cycles (js/cycle/status-rules.js: period estimates are
   low confidence). No new medical rule is added here. */
export const CYCLE_TELL = Object.freeze({
  setup: Object.freeze({ regularity: 'irregular' }),
  title: 'Your cycle diary should know this.',
  body: 'Tell it your periods are irregular? It will then mark its period estimates as low confidence. If you have not used the diary yet, it asks your permission first.',
  yes: 'Tell my cycle diary', no: 'Not now',
  done: 'Your cycle diary will be told when it opens.',
});
/** True when a saved report should carry the offer: she chose "Irregular periods". */
export const tellsCycle = ids => (ids || []).includes('irregularPeriods');

/** The evidence limit, in one line, shown with every saved report. */
export const EVIDENCE_LIMIT = 'This is your own report. The app has not checked it, and it is not a medical opinion.';

/* ---------- Saving a report ---------- */
export const LIMITS = Object.freeze({ note: 300, reports: 200, concerns: 6 });
const state = S => { const s = (S.skinHair ||= {}); s.reports ||= []; return s; };
/**
 * Save a report. @returns {{ ok: true, report, view } | { ok: false, error }}
 * view: { saved, limit, next } is exactly what the screen shows after saving.
 */
export function addReport(S, { concerns = [], note = '', answers = {}, at, id } = {}) {
  const ids = [...new Set(concerns)].filter(c => concernOf(c)).slice(0, LIMITS.concerns);
  if (!ids.length) return { ok: false, error: 'Pick at least one concern.' };
  if (!Number.isFinite(at)) return { ok: false, error: 'No date.' };
  const asked = followUpsFor(ids), kept = Object.fromEntries(asked.filter(f => typeof answers?.[f.id] === 'boolean').map(f => [f.id, answers[f.id]]));
  const next = nextAction(ids, kept);
  const report = { id: id || `r${at}`, at, concerns: ids, note: String(note ?? '').trim().slice(0, LIMITS.note), answers: kept, next: next.id };
  const s = state(S); s.reports.push(report); while (s.reports.length > LIMITS.reports) s.reports.shift();
  return { ok: true, report, view: savedView(report) };
}
export function removeReport(S, id) { const s = state(S), n = s.reports.length; s.reports = s.reports.filter(r => r.id !== id); return s.reports.length < n; }
export const removeAllReports = S => { const s = state(S), n = s.reports.length; s.reports = []; return n; };
export const reportsOf = S => [...(S?.skinHair?.reports || [])].sort((a, b) => b.at - a.at);
const labels = ids => (ids || []).map(id => concernOf(id)?.label).filter(Boolean);
/** After saving: the saved result, the evidence limit in one line, and one next action. */
export function savedView(report) {
  const next = NEXT[report?.next] || NEXT.skin;
  return { saved: `Saved on this phone: ${labels(report?.concerns).join(', ')}.`, note: report?.note || '', limit: EVIDENCE_LIMIT, next };
}

/* ---------- What the camera can and cannot assess ---------- */
export const CAMERA = Object.freeze({
  can: Object.freeze([
    'Show shine, redness, dark spots and texture on the surface, in good light.',
    'Keep dated photos of the same view, so you can look back.',
  ]),
  cannot: Object.freeze([
    'Name a skin, scalp or hair condition.',
    'Tell you a mark or mole is safe.',
    'See hormones, water in the skin, sun damage under the skin or hair roots.',
    'Count hairs, or tell if hair loss will last.',
    'Tell a real change from a change in light, make-up, styling or camera.',
  ]),
});
/** When a photo cannot be read. The first sentence is the fixed fallback line; the full line never reassures. */
export const FALLBACK = Object.freeze({
  line: 'I can\'t assess that from this image',
  full: inconclusiveLine(),
  actions: Object.freeze([{ id: 'retake', label: 'Retake' }, { id: 'manual', label: 'Log manually' }, { id: 'help', label: 'Get help' }]),
});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The block for a module's own "could not read this photo" result. The module keeps its own Retake button; this adds
 *  the line and the two other ways forward. Both open the Skin and hair entry (route 'skinhair'). */
export function fallbackHTML(idPrefix = 'sh') {
  return `<p class="small" style="margin:0" id="${esc(idPrefix)}CantAssess">${esc(FALLBACK.full)}</p>
    <div class="btn-row"><button type="button" class="ghost" data-go="skinhair" id="${esc(idPrefix)}LogManual">${FALLBACK.actions[1].label}</button><button type="button" class="ghost" data-go="skinhair" id="${esc(idPrefix)}GetHelp">${FALLBACK.actions[2].label}</button></div>`;
}

/* ---------- Compare progress: which existing screen holds two photos of one view ---------- */
export function compareTargets(S) {
  const out = [], checks = (S?.skinCheck?.checks || []).filter(c => c && c.zones && c.lightOk !== false && c.quality !== 'poor');
  if (checks.length >= 2) out.push({ id: 'face', label: 'Face photos', go: 'skincheck' });
  const byView = {}; for (const s of S?.beauty?.hair?.scalp?.scans || []) if (s?.view) byView[s.view] = (byView[s.view] || 0) + 1;
  if (Object.values(byView).some(n => n >= 2)) out.push({ id: 'scalp', label: 'Scalp photos', go: 'scalp' });
  return out;
}
export const COMPARE_NEED = 'You need two photos of the same view first. Take one today and one later, the same way.';

/* ---------- What a visit summary may list (js/visit-summary.js gather) ---------- */
const VIEW_WORDS = { crown: 'crown', parting: 'parting', front: 'front hairline', templeL: 'left temple', templeR: 'right temple' };
/**
 * The member's own records as summary sources. Cycle and condition items carry source: 'cycle' | 'condition', so
 * js/visit-summary.js leaves them out unless the member has turned the link on.
 */
export function summarySources(S) {
  const captures = [
    ...(S?.skinCheck?.checks || []).filter(c => c && c.id != null).map(c => ({ id: `face-${c.id}`, at: c.at, kindLabel: 'Face photo check', view: 'front', hasImage: !!c.photo })),
    ...(S?.beauty?.hair?.scalp?.scans || []).filter(s => s && s.id != null).map(s => ({ id: `scalp-${s.id}`, at: s.at, kindLabel: 'Scalp photo', view: VIEW_WORDS[s.view] || '', hasImage: true })),
    ...(S?.beauty?.hair?.photos || []).filter(p => p && p.id != null).map(p => ({ id: `hair-${p.id}`, at: p.at, kindLabel: 'Hair photo', view: '', hasImage: !!p.kept })),
  ];
  const concerns = [], symptoms = [];
  for (const r of S?.skinHair?.reports || []) {
    for (const id of r.concerns || []) { const c = concernOf(id), cyc = areaOf(id) === 'cycle'; if (!c) continue;
      (cyc ? symptoms : concerns).push(cyc ? { id: `${r.id}-${id}`, at: r.at, text: c.label, source: 'cycle' } : { id: `${r.id}-${id}`, at: r.at, label: c.label }); }
    if (r.note) symptoms.push({ id: `${r.id}-note`, at: r.at, text: r.note, ...((r.concerns || []).every(id => areaOf(id) === 'cycle') ? { source: 'cycle' } : {}) });
  }
  const products = (S?.beauty?.skin?.routine?.products || []).filter(p => p && p.id != null).map(p => ({ id: p.id, at: p.at, name: p.name }));
  const reports = Object.values(S?.profile?.conditionRecords || {}).filter(r => r && r.status !== 'entered-in-error').map(r => ({ id: `cond-${r.id}`, at: r.at, text: recordLine(r), source: 'condition' }));
  return { captures, concerns, products, symptoms, reports };
}
