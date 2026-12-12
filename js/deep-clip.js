// Trim and shrink a clip on the phone before upload, so less data goes over mobile networks.
//
// - Trim: the athlete picks start and end (or the first 20 s are used). The server also only reads that part.
// - Shrink: when the clip is large, it is re-recorded at up to 720 pixels on the short side with the browser's own
//   encoder (canvas + MediaRecorder). This plays the clip once in real time, so it is skipped for slow-motion clips
//   (re-recording at normal speed would throw away the extra frames that ground-contact times need) and wherever
//   the browser can't record MP4/WebM. Then the original trimmed range is sent and the server trims it.

export const SHRINK_OVER_BYTES = 25 * 1024 * 1024;
export const TARGET_SHORT_SIDE = 720;

/** Decide what to do with a clip. meta: { size, duration, width, height, fps? }. */
export function clipPlan(meta, { startS = 0, endS = null, maxSeconds = 20, canRecord = true } = {}) {
  const dur = Number(meta?.duration) || 0;
  const start = Math.max(0, Math.min(Number(startS) || 0, Math.max(0, dur - 0.5)));
  let end = endS == null ? dur : Math.min(dur, Number(endS));
  if (!(end > start)) end = dur;
  end = Math.min(end, start + maxSeconds);
  const slowMo = (meta?.fps || 0) > 65;
  const short = Math.min(meta?.width || 0, meta?.height || 0);
  const scale = short > TARGET_SHORT_SIDE ? TARGET_SHORT_SIDE / short : 1;
  const keptShare = dur > 0 ? (end - start) / dur : 1;
  const estBytes = Math.round((meta?.size || 0) * keptShare * scale * scale);
  const shrink = canRecord && !slowMo && (meta?.size || 0) * keptShare > SHRINK_OVER_BYTES;
  return { startS: +start.toFixed(2), endS: +end.toFixed(2), slowMo, shrink, scale: shrink ? scale : 1,
    width: Math.round((meta?.width || 0) * (shrink ? scale : 1) / 2) * 2, height: Math.round((meta?.height || 0) * (shrink ? scale : 1) / 2) * 2,
    estBytes: shrink ? Math.min(estBytes, 8e6 * (end - start) / 8) : Math.round((meta?.size || 0)) };
}

/** Best MediaRecorder type available, or null. */
export function recorderType(MR = globalThis.MediaRecorder) {
  if (!MR?.isTypeSupported) return null;
  return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MR.isTypeSupported(t)) || null;
}

/** Read duration, size and frame size of a video file in the browser. */
export function readMeta(file) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true;
    const url = URL.createObjectURL(file);
    v.onloadedmetadata = () => { resolve({ size: file.size, duration: v.duration, width: v.videoWidth, height: v.videoHeight, type: file.type }); URL.revokeObjectURL(url); };
    v.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This video can’t be read on this phone.')); };
    v.src = url;
  });
}

/** Re-record [startS, endS] smaller. Resolves to a Blob, or to null if it can't (then send the original). */
export async function shrink(file, plan, { onProgress } = {}) {
  const type = recorderType();
  if (!plan.shrink || !type || typeof document === 'undefined') return null;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(file);
  try {
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('read')); });
    const c = document.createElement('canvas'); c.width = plan.width; c.height = plan.height;
    const g = c.getContext('2d');
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4e6 });
    const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
    v.currentTime = plan.startS; await new Promise(r => { v.onseeked = r; });
    rec.start(1000); await v.play();
    await new Promise(res => {
      const tick = () => {
        g.drawImage(v, 0, 0, c.width, c.height);
        onProgress?.(Math.min(1, (v.currentTime - plan.startS) / (plan.endS - plan.startS)));
        if (v.currentTime >= plan.endS || v.ended) return res();
        (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick));
      };
      tick();
    });
    v.pause(); await new Promise(r => { rec.onstop = r; rec.stop(); });
    const blob = new Blob(parts, { type: type.split(';')[0] });
    return blob.size > 0 && blob.size < file.size ? blob : null;
  } catch { return null; } finally { URL.revokeObjectURL(v.src); }
}
