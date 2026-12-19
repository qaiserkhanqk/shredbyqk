// Exercise demo videos: 20 library exercises matched to the free clips from Your Move
// (https://ymove.app/free-exercise-videos, downloaded 12 Dec 2026). Licence on that page: free for commercial use,
// credit required wherever a video shows, not to be resold or offered as a standalone library. The 25 MP4 files are
// bundled in media/exercise (source list: media/exercise/SOURCE.json); MEDIA.exerciseVideos (js/cloud-config.js) says
// where they are. Empty address: nothing is shown.
// Not matched (no like-for-like library exercise): kettlebell-push-press, kettlebell-romanian-deadlift,
// goblet-squat-with-kettlebell, glute-kickback-machine,
// cable-woodchop-high-to-low (the library's wood chop is a rehab exercise: rehab items go through the physio).
import { MEDIA } from './cloud-config.js';

export const VIDEO_CREDIT = Object.freeze({ text: 'Exercise video by Your Move', url: 'https://ymove.app' });
export const EX_VIDEOS = Object.freeze({
  squat: 'barbell-back-squat', benchPress: 'barbell-bench-press', deadlift: 'barbell-deadlift', lateralRaise: 'dumbbell-lateral-raise',
  hammerCurl: 'hammer-curls', dbRow: 'single-arm-dumbbell-row-legs-apart', gobletSquat: 'dumbbell-goblet-squat', kbSwing: 'kettlebell-swing',
  cableFly: 'cable-crossover-mid', lyingLegCurl: 'lying-cable-leg-curl', latPulldown: 'lat-pulldown',
  cableRow: 'seated-cable-row-close-v-bar', machinePress: 'seated-machine-chest-press', cableLateral: 'cable-lateral-raise', facePull: 'cable-rope-face-pull',
  cableCurl: 'cable-bicep-curl-rope', pushdown: 'cable-tricep-pushdown', ohExtension: 'overhead-cable-rope-extension', legExtension: 'leg-extension', legPress: 'leg-press',
});

/** The video address for a library exercise, or null (no clip, or no hosting address set). */
export function videoFor(libId, base = MEDIA.exerciseVideos) {
  const f = EX_VIDEOS[libId]; if (!f || !base) return null;
  return `${String(base).replace(/\/+$/, '')}/${f}.mp4`;
}
/** The demo video with its credit line, as HTML; '' when there is none. */
export function videoHtml(libId, name, esc, base) {
  const src = videoFor(libId, base); if (!src) return '';
  return `<div class="ex-video"><video src="${esc(src)}" controls playsinline muted loop preload="none" aria-label="${esc(name)} demo video"></video>`
    + `<p class="muted small" style="margin:4px 0 0"><a href="${VIDEO_CREDIT.url}" target="_blank" rel="noopener">${VIDEO_CREDIT.text}</a></p></div>`;
}
