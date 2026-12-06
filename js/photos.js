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
