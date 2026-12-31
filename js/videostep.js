// Reading an uploaded video one frame at a time, for the timed tests (jump, landing, Combine, rehab measurements).
//
// Why (QK's iPhone 12, 2026-12-09: "needs 50 fps" on 8 jump uploads, and slow-mo clips not read): uploads used to be
// PLAYED (at half speed, or full speed when slow-motion was chosen) while the pose model read whatever frame was on
// screen. The heavy model takes about 100 ms a frame on a phone, so most frames went by unread, and the "frame rate"
// the tests measured was the model's reading rate, not the video's: about 20 fps for a 30 or 60 fps file, about 40 fps
// for a slow-motion file (it played at full speed). Every timed test then said the recording was below 50 fps.
// Now the video is paused and stepped: seek to each frame, read it, then the next, so every frame (up to a cap) is
// read and timed by its own place in the file.
//
// Pure helpers (unit tested in tests/video-timing.test.mjs) plus two small browser helpers (probe and seek).

/**
 * The time the body tracker is told for each picture (30 Dec 2026). The tracker smooths movement by the clock. Uploads were
 * stamped with the moment each frame was READ, about 100 ms apart on a phone for frames 33 ms apart in the video, so fast
 * movement was flattened, by a different amount on every read: 3 of 5 squats counted, and 17 steps then 16 from one clip.
 * An uploaded clip now carries its own time. One clock for the page, because the same tracker serves every screen and
 * refuses a time that goes backwards.
 */
let lastStamp = 0;
export const poseStamp = (now = performance.now()) => (lastStamp = Math.max(lastStamp + 1, now));
/** A new clip: returns ms-in-the-clip → the tracker's time. A second's gap separates it from whatever was tracked before. */
export function clipStamps(now = performance.now()) { const base = Math.max(lastStamp, now) + 1000; return ms => poseStamp(base + ms); }

/** The fastest real frame rate a phone records (240 fps slow-motion), with a margin. */
export const MAX_REAL_FPS = 260;

/** Median gap (seconds) between frame times, ignoring repeats. null with fewer than 3 gaps. */
export function medianInterval(times) {
  const d = [];
  for (let i = 1; i < times.length; i++) { const g = times[i] - times[i - 1]; if (g > 1e-5) d.push(g); }
  if (d.length < 3) return null;
  d.sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)];
}

/** Phone and camera frame rates. A measured interval within 6% of one of them is snapped to the nearest: frame times
 *  in a file are often stored to the millisecond, so a 60 fps file measures 17 ms (59 fps) and a 240 fps one 4 ms (250). */
export const COMMON_FPS = [24, 25, 30, 48, 50, 60, 90, 100, 120, 240];
export function snapInterval(iv) {
  if (!(iv > 0)) return iv;
  const fps = 1 / iv, near = COMMON_FPS.reduce((b, f) => (Math.abs(fps - f) < Math.abs(fps - b) ? f : b));
  return Math.abs(fps - near) / near <= 0.06 ? 1 / near : iv;
}

/**
 * The time scale to use for a file: the slow-motion setting the person chose, unless the file itself says otherwise.
 * A slowed-down slow-motion file stores its frames at a normal playback rate (30 or 60 a second of playback), so its
 * real frame rate is the playback rate × the slow-down. If that would be faster than any phone films, the file must
 * play at real speed (an original high-frame-rate file), and the setting is not applied.
 * @param chosen 1, 4 or 8; @param fileFps frames per second of playback (null when unknown)
 * @returns { timeScale, realFps, note }
 */
export function resolveSlow(chosen, fileFps) {
  const k = chosen > 1 ? chosen : 1;
  if (!(fileFps > 0)) return { timeScale: k, realFps: null, note: '' };
  if (k > 1 && fileFps * k > MAX_REAL_FPS) {
    return { timeScale: 1, realFps: Math.round(fileFps), note: `This video already plays at real speed (${Math.round(fileFps)} fps), so the slow-motion setting wasn't needed and wasn't used.` };
  }
  return { timeScale: k, realFps: Math.round(fileFps * k), note: '' };
}

/**
 * Times (seconds) to seek to: the middle of each frame (so rounding can't land on the frame before), every frame up to
 * maxFrames, then every 2nd, 3rd… frame so a long high-frame-rate file still finishes in reasonable time.
 * steady: walking or running, the same all through: a long clip is read whole-frame from its middle instead of thinned out
 * (a 52 s walk was read at 15 a second). realFps: a very fast file may still skip frames, down to 50 a second.
 * @returns { times, every, middle } every: frames skipped between reads (1 = every frame); middle: seconds of the file read, when not all
 */
export function stepPlan(duration, interval, { maxFrames = 1200, steady = false, realFps = 0 } = {}) {
  if (!(duration > 0) || !(interval > 0)) return { times: [], every: 1 };
  const n = Math.floor(duration / interval), times = [];
  if (steady && n > maxFrames) {
    const every = Math.min(Math.max(1, Math.floor(realFps / 50)), Math.ceil(n / maxFrames)), span = Math.min(n, maxFrames * every), from = Math.floor((n - span) / 2);
    for (let k = from; k < from + span; k += every) times.push(+((k + 0.5) * interval).toFixed(6));
    return { times, every, ...(span < n ? { middle: span * interval } : {}) };
  }
  const every = Math.max(1, Math.ceil(n / maxFrames));
  for (let k = 0; k < n; k += every) { const t = (k + 0.5) * interval; if (t < duration - Math.min(0.02, interval / 4)) times.push(+t.toFixed(6)); }
  return { times, every };
}

/**
 * How many frames of an uploaded set to read. Every frame of a short clip (450: 15 s at 30 a second); a longer set at
 * about 15 a second (12 or more for the rates phones film at) [J]: enough to count reps, and half the wait. The timed tests
 * keep every frame up to 1,500, which would leave a five-minute set at 5 a second.
 */
export const FORM_FPS = 15;
export const formMaxFrames = duration => Math.max(450, Math.ceil((duration || 0) * FORM_FPS));

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * Seek and wait for the frame. Resolves { ok, mediaTime } — ok false if the browser never confirms the seek within
 * timeoutMs (WebKit can stay silent on a seek close to the end of a file, which used to hang the upload for good).
 * mediaTime: the shown frame's own time when the browser reports it (requestVideoFrameCallback), else null. Browsers
 * don't always report a paused seek, and a report can belong to an earlier frame, so the caller checks it is near t.
 */
export function seekFrame(video, t, { timeoutMs = 4000 } = {}) {
  return new Promise(resolve => {
    let done = false, mediaTime = null, rv = 0;
    const finish = ok => { if (done) return; done = true; clearTimeout(timer); video.removeEventListener('seeked', onSeeked); if (rv && video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(rv); resolve({ ok, mediaTime }); };
    const onSeeked = () => { if (mediaTime != null || !rv) return finish(true); setTimeout(() => finish(true), 60); }; // give the frame callback a moment
    const timer = setTimeout(() => finish(false), timeoutMs);
    if ('requestVideoFrameCallback' in video) rv = video.requestVideoFrameCallback((_, md) => { mediaTime = md.mediaTime; if (video.seeking === false) finish(true); });
    video.addEventListener('seeked', onSeeked);
    try { video.currentTime = t; } catch { finish(false); }
  });
}

/**
 * The file's own frame interval (seconds of playback per frame), measured by playing a short stretch at quarter speed
 * and reading each shown frame's time. Two stretches (start and middle): a slowed slow-motion file can have a
 * normal-speed lead-in, so the larger interval (the slowed part, where the movement usually is) is used; reading by
 * the smaller one would read each slowed frame several times. null if the browser can't report frame times.
 */
export async function probeInterval(video, { wallMs = 1500 } = {}) {
  if (!('requestVideoFrameCallback' in video)) return null;
  const at = [0], dur = video.duration;
  if (dur > 3) at.push(dur / 2 - 0.5);
  const found = [];
  for (const from of at) {
    await seekFrame(video, from, { timeoutMs: 2000 });
    const times = []; let id = 0, stop = false;
    const cb = (_, md) => { times.push(md.mediaTime); if (!stop && times.length < 40) id = video.requestVideoFrameCallback(cb); };
    id = video.requestVideoFrameCallback(cb);
    video.playbackRate = 0.25;
    try { await video.play(); } catch { stop = true; }
    const t0 = performance.now();
    while (!stop && times.length < 25 && performance.now() - t0 < wallMs && !video.ended) await sleep(40);
    stop = true; video.pause(); video.cancelVideoFrameCallback?.(id); video.playbackRate = 1;
    const iv = medianInterval(times);
    if (iv) found.push(iv);
  }
  return found.length ? snapInterval(Math.max(...found)) : null;
}
