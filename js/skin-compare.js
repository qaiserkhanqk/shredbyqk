// May these two saved photos be compared? (master brief 23 Dec 2026, section 08 C, journey 10.)
// Pure: no DOM, storage or clock. Tested in tests/skin-compare.test.mjs.
//
// One rule for face checks, scalp scans and hair photos: a change is only shown when both photos were taken the same
// way. "An improved camera is not improved skin." A field that was not recorded is UNKNOWN. Unknown is never treated
// as "same": an unknown view or light blocks the comparison; an unknown camera, phone or make-up state cannot block it
// (older records never stored these) but is listed in `unknown` so the screen can say so.
//
// No new threshold lives here. Light is compared with the rule each module already uses and tests:
//   face  → similarLight (js/skincheck.js, signed off 12 Dec 2026)
//   scalp → lightDiffers (js/skin.js), as js/scalp.js comparable() does
//   hair  → lightDiffers (js/skin.js), as js/hair.js lightCheck does
// Wash day, parting side and light colour for scalp photos stay in js/scalp.js comparable(); merge() joins the two.
import { similarLight } from './skincheck.js';
import { lightDiffers } from './skin.js';

export const TITLE = 'These two photos can\'t be compared fairly';
export const ACTIONS = Object.freeze([{ id: 'retake', label: 'Retake' }, { id: 'pick', label: 'Pick another' }]);
export const SAME_DAY_NOTE = 'Both photos are from the same day. This checks the photo, not a change in you.';
export const REASONS = Object.freeze({
  need: 'Two photos are needed.',
  kind: 'They are different kinds of photo.',
  viewUnknown: 'The view was not recorded for one photo.',
  view: 'They are different views.',
  quality: 'One photo was blurred or low quality.',
  motion: 'The phone or your head moved in one photo.',
  harsh: 'The light was too harsh or too dark in one photo.',
  lightUnknown: 'The light was not recorded for one photo.',
  light: 'The light was different.',
  lens: 'They were taken with different cameras (front and back).',
  device: 'They were taken on different phones. A better camera is not a change in you.',
  covering: 'Something covered the area in one photo.',
  filter: 'A filter or beauty mode was on in one photo.',
  makeup: 'Make-up was on in one photo and not the other.',
  wet: 'Hair was wet in one photo and dry in the other.',
});
const UNKNOWN = Object.freeze({ lens: 'which camera (front or back)', device: 'which phone', makeup: 'make-up', filter: 'filters', covering: 'coverings', wet: 'wet or dry hair', quality: 'photo quality' });

const tri = v => (v === true ? true : v === false ? false : null); // true | false | null (unknown)
const known = v => v != null && v !== '';
const flagsOf = f => ({ harsh: tri(f?.harsh), motion: tri(f?.motion), covering: tri(f?.covering), filter: tri(f?.filter), makeup: tri(f?.makeup), wet: tri(f?.wet) });

/* ---------- The app's saved records → one shape ---------- */
/** A saved face check (js/skinscan.js toCheck). The guided scan has one view (front of the face). Only a check that
 *  passed the light and sharpness gate is ever saved, so harsh and motion are false; a legacy failed check is poor. */
export function fromFace(c) {
  if (!c) return null;
  const poor = c.lightOk === false || c.quality === 'poor';
  return { kind: 'face', id: c.id, at: c.at, view: c.view || 'face-front', light: c.light || null, quality: poor ? 'poor' : c.quality === 'ok' ? 'ok' : null,
    lens: c.lens || null, device: c.device || null, flags: flagsOf({ harsh: poor ? null : false, motion: poor ? null : false, ...(c.flags && !Array.isArray(c.flags) ? c.flags : {}), makeup: c.makeup, filter: c.filter }) };
}
/** A saved scalp scan (js/scalp.js record). Blur, too dark and too bright stop the save there, so a saved scan is 'ok'. */
export function fromScalp(s) {
  if (!s) return null;
  return { kind: 'scalp', id: s.id, at: s.at, view: s.view || null, light: s.light && Number.isFinite(s.light.mean) ? s.light.mean : null, quality: s.sharp != null ? 'ok' : null,
    lens: s.lens || null, device: s.device || null, flags: flagsOf({ harsh: s.light ? false : null, motion: s.sharp != null ? false : null, covering: s.covering, filter: s.filter, wet: s.wet }) };
}
/** A hair photo (js/hair-ui.js): { id, at, light, view? }. The view is asked since 26 Dec 2026; older photos stay unknown. */
export function fromHair(p) {
  if (!p) return null;
  return { kind: 'hair', id: p.id, at: p.at, view: p.view || null, light: Number.isFinite(p.light) ? p.light : null, quality: null, lens: p.lens || null, device: p.device || null, flags: flagsOf({ covering: p.covering, filter: p.filter, wet: p.wet }) };
}

/**
 * Which two hair photos go side by side (audit A04 and A10, 26 Dec 2026). has(p) says whether the picture itself is on
 * this phone: a photo that was never saved, was deleted or was lost can never be the baseline.
 * → { saved, lost, last, first, guard }. first = the earliest picture there is, of the same view as the latest when one
 *   exists. guard = comparable(first, last), or null with fewer than two pictures. lost = marked as saved, but gone.
 */
export function hairPair(photos = [], has = () => false) {
  const all = (photos || []).filter(Boolean).slice().sort((a, b) => a.at - b.at), saved = all.filter(p => has(p)), last = saved.at(-1) || null;
  const before = saved.slice(0, -1), first = (last?.view && before.find(p => p.view === last.view)) || before[0] || null;
  return { saved, lost: all.filter(p => p.kept && !has(p)).length, last, first, guard: first ? comparable(fromHair(first), fromHair(last)) : null };
}

const sameLight = (kind, a, b) => (kind === 'face' ? similarLight(a, b) : !lightDiffers(a, b) && !lightDiffers(b, a));
const sameDay = (a, b) => { if (!Number.isFinite(a) || !Number.isFinite(b)) return false; const x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };

/**
 * May these two captures be compared? Each is { kind, view, light, quality, lens, device, flags, at } (see from*()).
 * @returns {{ ok: boolean, reasons: string[], unknown: string[], sameDay: boolean, note: string }}
 *   reasons: plain words, one per problem. unknown: what was not recorded for at least one photo (does not block).
 */
export function comparable(a, b) {
  if (!a || !b) return { ok: false, reasons: [REASONS.need], unknown: [], sameDay: false, note: '' };
  const r = [], u = [], fa = flagsOf(a.flags), fb = flagsOf(b.flags);
  if (known(a.kind) && known(b.kind) && a.kind !== b.kind) r.push(REASONS.kind);
  if (!known(a.view) || !known(b.view)) r.push(REASONS.viewUnknown);
  else if (a.view !== b.view) r.push(REASONS.view);
  if (a.quality === 'poor' || b.quality === 'poor') r.push(REASONS.quality);
  else if (!known(a.quality) || !known(b.quality)) u.push(UNKNOWN.quality);
  if (fa.motion || fb.motion) r.push(REASONS.motion);
  if (fa.harsh || fb.harsh) r.push(REASONS.harsh);
  else if (!known(a.light) || !known(b.light)) r.push(REASONS.lightUnknown);
  else if (!sameLight(a.kind, a.light, b.light)) r.push(REASONS.light);
  if (known(a.lens) && known(b.lens)) { if (a.lens !== b.lens) r.push(REASONS.lens); } else u.push(UNKNOWN.lens);
  if (known(a.device) && known(b.device)) { if (a.device !== b.device) r.push(REASONS.device); } else u.push(UNKNOWN.device);
  // A covering or a filter in either photo blocks. Make-up and wet hair block when the two photos differ.
  if (fa.covering || fb.covering) r.push(REASONS.covering); else if (fa.covering == null || fb.covering == null) u.push(UNKNOWN.covering);
  if (fa.filter || fb.filter) r.push(REASONS.filter); else if (fa.filter == null || fb.filter == null) u.push(UNKNOWN.filter);
  if (fa.makeup != null && fb.makeup != null) { if (fa.makeup !== fb.makeup) r.push(REASONS.makeup); } else if (a.kind === 'face') u.push(UNKNOWN.makeup);
  if (fa.wet != null && fb.wet != null) { if (fa.wet !== fb.wet) r.push(REASONS.wet); } else if (a.kind !== 'face') u.push(UNKNOWN.wet);
  const same = sameDay(a.at, b.at);
  return { ok: !r.length, reasons: r, unknown: u, sameDay: same, note: !r.length && same ? SAME_DAY_NOTE : '' };
}

/** Join another module's own { ok, reasons } (for example js/scalp.js comparable) with the guard above. */
export function merge(own, guard) {
  const o = own?.reasons || []; let g = guard?.reasons || [];
  // The same fact is said once: js/scalp.js words view and light its own way.
  if (o.some(x => /different views/.test(x))) g = g.filter(x => x !== REASONS.view);
  if (o.some(x => /brighter or dimmer/.test(x))) g = g.filter(x => x !== REASONS.light);
  const ok = !!own?.ok && !!guard?.ok;
  return { ok, reasons: [...new Set([...o, ...g])], unknown: guard?.unknown || [], sameDay: !!guard?.sameDay, note: ok ? guard.note || '' : '' };
}

/** Face "since your first check" (js/skincheck.js sinceStart): no rows and no trend when the pair is not fair. */
export function fairSince(ss) {
  if (!ss || !ss.rows?.length) return ss;
  const g = comparable(fromFace(ss.base), fromFace(ss.cur));
  return g.ok ? ss : { ...ss, rows: [], series: [], fairLight: false, unfair: g.reasons, note: `${TITLE}. ${g.reasons.join(' ')}` };
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The block shown in place of any change line. retake / pick: the data attributes of the two buttons. */
export function blockedHTML(reasons = [], { id = 'cmpBlocked', retake = 'data-cmpretake', pick = 'data-cmppick' } = {}) {
  return `<div id="${esc(id)}" role="status"><p class="small" style="margin:0"><b>${esc(TITLE)}</b></p>
    <ul class="sk-list">${reasons.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
    <div class="btn-row"><button type="button" class="ghost" ${retake}>${ACTIONS[0].label}</button><button type="button" class="ghost" ${pick}>${ACTIONS[1].label}</button></div></div>`;
}
