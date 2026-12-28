// Progress photos: front, side and back, compared side by side (2026-12-04, like Everfit and Hevy).
// Pure helpers here (tested by tests/photos.test.mjs); the screen part is js/photos-ui.js.
// Photos live only in this phone's IndexedDB, resized; they are never in S, so they are never synced or uploaded.
export const POSES = Object.freeze([{ id: 'front', name: 'Front' }, { id: 'side', name: 'Side' }, { id: 'back', name: 'Back' }]);
export const MAX_W = 720;
const pad = n => String(n).padStart(2, '0');
export const dateKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** One photo per pose per day: a second one the same day replaces the first. */
export const photoKey = (pose, t) => `${dateKey(t)}_${pose}`;
/** The size to save at: at most MAX_W wide, same shape. */
export const fitSize = (w, h, max = MAX_W) => w <= max ? { w, h } : { w: max, h: Math.round(h / w * max) };
/** Dates that have a photo for this pose, oldest first. list: [{ key, pose, at }] */
export const datesFor = (list, pose) => list.filter(p => p.pose === pose).sort((a, b) => a.at - b.at);
/** What to compare: the first photo and the newest (or a chosen older one against the newest). */
export function pair(list, pose, fromKey) {
  const d = datesFor(list, pose); if (!d.length) return null;
  const last = d[d.length - 1], first = (fromKey && d.find(p => p.key === fromKey)) || d[0];
  return { first, last, same: first.key === last.key, days: Math.round((last.at - first.at) / 864e5) };
}

/* 27 Dec 2026 (six-month Twin brief, section 3): taking the photo the same way, and saying when two are not alike. */
export const GUIDE = Object.freeze(['Face a window. No flash.', 'Prop the phone at hip height, about 2 metres away.', 'Head to feet in the picture, arms a little out.', 'Same spot, same clothes, same time of day.']); // [J] photography practice
export const LIGHT = Object.freeze({ dark: 50, bright: 225, gap: 45 }); // [J] mean brightness, 0 to 255
/** Mean brightness of RGBA pixels, or null when there are none. */
export function brightness(px) { let t = 0, n = 0; for (let i = 0; i + 2 < (px?.length || 0); i += 4) { t += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; n++; } return n ? Math.round(t / n) : null; }
/** A new photo worth taking again: 'dark', 'bright', 'wide' (lying on its side) or ''. */
export const retake = m => (m?.light != null && m.light < LIGHT.dark ? 'dark' : m?.light != null && m.light > LIGHT.bright ? 'bright' : m?.w > m?.h ? 'wide' : '');
/** Why two photos are hard to compare: ['light', 'shape']. Older photos with nothing measured say 'unknown'. */
export function unlike(a, b) {
  if (!a || !b || [a.light, b.light, a.w, a.h, b.w, b.h].some(v => !Number.isFinite(v))) return ['unknown'];
  return [Math.abs(a.light - b.light) > LIGHT.gap ? 'light' : '', Math.abs(a.w / a.h - b.w / b.h) > 0.08 ? 'shape' : ''].filter(Boolean);
}
