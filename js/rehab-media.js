// The picture spot in the rehab session (29 Dec 2026): a short silent clip, or the drawing until a clip exists.
// To add a clip: put <file>.mp4 in the folder MEDIA.rehabVideos names (js/cloud-config.js), then add a line below with the
// day a physio checked it against the exercise's written steps. A clip with no check date never plays.
//   exerciseId: { file: 'glute-bridge', checked: 'YYYY-MM-DD' },
// Neither a clip nor a drawing shows when the plan changes how the exercise is done ("to 70°", "small range"): the
// picture would show the full movement beside a smaller one. Pure except startClip. Tested by tests/rehab-media.test.mjs.
import { MEDIA } from './cloud-config.js';

export const REHAB_CLIPS = Object.freeze({
});

/** The clip's address, or null: not listed, not checked by a physio, or no safe folder address. */
export function clipFor(id, { clips = REHAB_CLIPS, base = MEDIA.rehabVideos } = {}) {
  const c = Object.hasOwn(clips, id) ? clips[id] : null;
  if (!c || !base || !/^[a-z0-9-]+$/.test(c.file) || !/^\d{4}-\d\d-\d\d$/.test(c.checked)) return null;
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(base) && !/^https:\/\//i.test(base)) return null;
  return `${base.replace(/\/+$/, '')}/${c.file}.mp4`;
}

// Words that leave the movement as pictured. Anything else in the dose hides the picture, new wording included.
const PLAIN = /\b(each|side|leg|arm|hand|foot|way|steps?|reps?|sets?|s|sec|seconds?|min|minutes?|daily|hold|slow|light|heavy|weighted)\b/gi;
export const plainDose = dose => !/[^\s\d×x.,–-]/i.test(String(dose ?? '').replace(PLAIN, ''));

/** What to show for a session step: { video, pics } or null. */
export function mediaFor(step, { lib = {}, clips, base } = {}) {
  if (!step || step.variant || !plainDose(step.dose)) return null;
  const video = clipFor(step.id, { clips, base }), pics = lib[step.id]?.img || [];
  return video || pics.length ? { video, pics } : null;
}

/** One name for a screen reader; the second drawing is the same exercise's end position. */
export const picsHtml = (pics, name, esc) => pics.map((src, i) => `<img src="${esc(src)}" alt="${i ? '' : esc(name)}" decoding="async" width="128" height="128">`).join('');
export function mediaHtml(m, name, { esc }) {
  if (!m) return '';
  return `<div class="rsess-pic">${m.video ? `<video src="${esc(m.video)}" muted loop playsinline preload="auto" aria-label="${esc(name)}"></video>` : picsHtml(m.pics, name, esc)}</div>`;
}

/** Plays the clip silently; a tap pauses it. fallback: the drawings, for when it cannot load (no signal). */
export function startClip(box, { reduce = false, fallback = '' } = {}) {
  const v = box?.querySelector('.rsess-pic video'); if (!v) return;
  v.muted = true;
  v.addEventListener('error', () => { v.outerHTML = fallback; });
  if (reduce) { v.controls = true; return; } // the phone's own play button, and nothing moves until it is pressed
  const play = () => { v.play()?.catch?.(() => { v.controls = true; }); };
  v.addEventListener('click', () => { if (v.controls) return; if (v.paused) play(); else v.pause(); });
  play();
}
