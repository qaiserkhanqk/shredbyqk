// A private timeline and a visit summary the member controls (master brief 23 Dec 2026, section 08 E, journey 09).
// Pure: no DOM, storage, clock or network. Tested in tests/visit-summary.test.mjs.
//
// What it is: a text summary built ON THE PHONE from items the member ticks, to show a clinician in person.
// What it is not: it is never sent, delivered or reviewed by this app. The only states are 'draft' and 'exported'.
//   - Every item can be left out. Nothing is ticked for the member in advance.
//   - A photo is listed by its date, view and id. The picture itself is only named for attaching when its own
//     "include the picture" box is ticked; this module never reads image bytes.
//   - Cycle and condition records join skin and hair ONLY after the member's own opt-in (link, default off). Declining
//     leaves every tool working alone. Withdrawing removes the joined view and anything worked out from it, and keeps
//     each diary as it was.
//   - No cause is named, no condition is suggested, no food, calorie or supplement change is made from this.
//   - Nothing here is in the coach sync, the coach feed or any shared screen (tests/visit-summary.test.mjs and
//     tests/privacy-payloads.test.mjs: the key 'skinHair' is in the "never leaves" list).
export const LABEL = 'Private export. Not sent to anyone. Not reviewed by a professional.';
export const STATES = Object.freeze(['draft', 'exported']);
export const STATE_WORDS = Object.freeze({ draft: 'Not exported yet', exported: 'Exported on this phone. Not sent.' });
export const WHO_SEES = 'Only you can see this. It stays on this phone until you show or share it yourself.';
export const AFTER_SHARE = 'If you share a copy yourself, this app cannot take that copy back.';
export const NO_CAUSE = 'These are your own records side by side. They do not show that one thing caused another.';
export const SECTIONS = Object.freeze([
  { id: 'capture', title: 'Photos' }, { id: 'concern', title: 'Concerns I reported' }, { id: 'product', title: 'Products I use' },
  { id: 'symptom', title: 'Symptoms I noted' }, { id: 'report', title: 'Reports I typed in' },
]);
const LINKED_SOURCES = Object.freeze(['cycle', 'condition']);

/* ---------- The opt-in that joins skin and hair with cycle or condition records ---------- */
export const LINK_ASK = 'Show my cycle and health notes beside my skin and hair notes?';
export const LINK_DETAIL = 'Off unless you turn it on. Either way, each diary keeps working by itself.';
export const linkOn = st => st?.link?.on === true;
/** Turn the link on or off. Off (or a withdrawal) removes the joined view and anything worked out from it; the diaries stay. */
export function setLink(st, on, at = null) {
  const out = { ...(st || {}) };
  if (on === true) { out.link = { on: true, at }; return out; }
  out.link = { on: false, at: null, ...(st?.link?.on ? { offAt: at } : {}) };
  delete out.linked;      // the joined timeline and any suggestion worked out from it
  delete out.linkedHint;
  return out;
}

/* ---------- Items ---------- */
const day = t => (Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'no date');
const oneLine = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
const item = (type, id, at, text, extra = {}) => ({ key: `${type}:${id}`, type, id: String(id), at: Number.isFinite(at) ? at : null, date: day(at), text: oneLine(text), ...extra });

/**
 * Everything the member could choose from, as plain items. Nothing is chosen here.
 * src: { captures: [{ id, at, kind, view }], concerns: [{ id, at, label }], products: [{ id, at, name }],
 *        symptoms: [{ id, at, text, source? }], reports: [{ id, at, text, source? }] }
 * An item whose source is 'cycle' or 'condition' is left out unless the link is on.
 */
export function gather(src = {}, st = {}) {
  const on = linkOn(st), keep = x => on || !LINKED_SOURCES.includes(x?.source);
  const out = [];
  for (const c of src.captures || []) if (c && c.id != null) out.push(item('capture', c.id, c.at, `${c.kindLabel || c.kind || 'Photo'}${c.view ? `, ${c.view}` : ''}`, { hasImage: !!c.hasImage }));
  for (const c of src.concerns || []) if (c && c.id != null) out.push(item('concern', c.id, c.at, c.label));
  for (const p of src.products || []) if (p && p.id != null) out.push(item('product', p.id, p.at, p.name));
  for (const s of (src.symptoms || []).filter(keep)) if (s && s.id != null) out.push(item('symptom', s.id, s.at, s.text, s.source ? { source: s.source } : {}));
  for (const r of (src.reports || []).filter(keep)) if (r && r.id != null) out.push(item('report', r.id, r.at, r.text, r.source ? { source: r.source } : {}));
  return out;
}
/** One private timeline: the same items, newest first. Items without a date go last. */
export const timeline = items => [...(items || [])].sort((a, b) => (b.at ?? -Infinity) - (a.at ?? -Infinity));

/**
 * The summary. picks: { [item.key]: true } for what the member ticked. images: { [capture id]: true } for the pictures
 * the member ticked to attach themselves. Nothing is included unless ticked.
 * @returns {{ label, state: 'draft', at, sections, text, count, imageIds }}
 */
export function build(items = [], picks = {}, { images = {}, at = null } = {}) {
  const chosen = (items || []).filter(i => picks?.[i.key] === true);
  const sections = SECTIONS.map(s => ({ ...s, items: timeline(chosen.filter(i => i.type === s.id)) })).filter(s => s.items.length);
  const imageIds = chosen.filter(i => i.type === 'capture' && i.hasImage && images?.[i.id] === true).map(i => i.id);
  const lines = [LABEL, `Made on ${day(at)}. ${WHO_SEES}`, ''];
  for (const s of sections) {
    lines.push(s.title);
    for (const i of s.items) lines.push(`- ${i.date}: ${i.text}${i.type === 'capture' ? ` (photo id ${i.id}${imageIds.includes(i.id) ? ', picture to attach' : ', picture not included'})` : ''}`);
    lines.push('');
  }
  if (!sections.length) lines.push('Nothing chosen yet.', '');
  if (sections.length > 1) lines.push(NO_CAUSE);
  lines.push(LABEL);
  return { label: LABEL, state: 'draft', at, sections, text: lines.join('\n'), count: chosen.length, imageIds };
}

/** After the member copies or prints it: the summary is 'exported'. There is no further state. */
export function markExported(summary, at = null) {
  return summary ? { ...summary, state: 'exported', exportedAt: at } : summary;
}
/** What may be kept about an export: when, and how many items. Never the text. */
export const exportNote = s => (s && s.state === 'exported' ? { at: s.exportedAt ?? s.at ?? null, state: 'exported', count: s.count } : null);
/** Guard for any screen or caller: is this a state the summary can be in? ('sent', 'delivered', 'reviewed' are not.) */
export const isState = s => STATES.includes(s);
