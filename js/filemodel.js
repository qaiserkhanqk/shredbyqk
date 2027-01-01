// Which tracker reads an uploaded set (31 Dec 2026). Both place the joints alike, but on a dark or backlit figure the
// heavy one scores clear joints low, and every frame under the counter's limit is dropped. The limits stay as they are:
// when the heavy tracker is unsure of a clip and the normal one (the live camera's) is clearly surer, the normal one reads it.
// Pure. Tests: tests/file-model.test.mjs.
import { bestSide } from './angles.js';
export const UNSURE = 0.75; // [J] well above the counter's 0.55 limit: the score moves a little between runs. Under it the two are compared
export const CLEARLY = 0.15; // [J]
/** Sixteen moments [J] spread through the clip, away from its ends. */
export const sampleTimes = (dur, n = 16) => (dur > 0 && Number.isFinite(dur) ? Array.from({ length: n }, (_, i) => dur * (i + 1) / (n + 1)) : []);
/** The low-quarter score of the side facing the camera: a rep is lost in a clip's worst stretch, not its typical one. A moment with nobody in it is 0. */
export function sureness(poses) { const s = poses.map(p => (p ? bestSide(p).conf : 0)).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 4)] : 0; }
export const surerModel = (heavy, full) => (heavy < UNSURE && full >= heavy + CLEARLY ? 'full' : 'heavy');
