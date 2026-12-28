// Two phones, one recording (iPhone app). The main phone shows a QR code, the second phone scans it and the two
// connect directly over Apple's Multipeer Connectivity (Wi-Fi/Bluetooth between the phones: no internet, no server).
// One record button starts and stops both at the same clock instant; the second phone then sends its video straight
// to the main phone. Video never leaves the two phones. Native side: ios/App/App/TwoPhonePlugin.swift.

/** The native plugin, or null (website, Android, or an older app). */
export const twoPhone = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.TwoPhone) || null;

export const PAIR_PLACES = {
  me: [['sideR', 'Side (athlete\'s right)'], ['sideL', 'Side (athlete\'s left)']],
  helper: [['back', 'Behind'], ['front', 'In front']],
};

const CHUNK = 4 * 1024 * 1024;
/** Read a clip the plugin holds into a File, in chunks (the bridge carries base64 text). */
export async function readPairClip(P, id, { maxBytes = 300 * 1024 * 1024, onProgress = () => {} } = {}) {
  const parts = [];
  let at = 0, size = Infinity;
  while (at < size) {
    const r = await P.readFile({ id, offset: at, length: CHUNK });
    size = r.size;
    if (size > maxBytes) throw new Error('The video is too large to analyse here. Record 10 seconds or less.');
    const bin = atob(r.data || ''); if (!bin.length) break;
    const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    parts.push(u8); at += u8.length; onProgress(Math.min(1, at / size));
  }
  return new File(parts, `${id}.mov`, { type: 'video/quicktime' });
}

/** A plain message for a failed or cancelled pairing, or null when the person simply closed it. */
export function pairError(e) {
  const m = String(e?.message || e || '');
  if (/cancel/i.test(m)) return null;
  if (/camera-denied/.test(m)) return 'Shred needs the camera for this. Open Settings › Shred › Camera, turn it on, then try again.';
  if (/no-view|no-clip/.test(m)) return 'Something went wrong on this phone. Close Shred, open it again and try once more.';
  return m || 'The two phones lost each other. Keep them within a few metres, Wi-Fi and Bluetooth on, and try again.';
}

/**
 * How to line the two videos up from the plugin's result. The phones' clocks are compared before recording (a short
 * ping back and forth); when that worked, the helper video's lag is known to within syncMs. When it didn't
 * (syncMs < 0), returns null and the clap or the movement is used instead, as for two separate cameras.
 */
export function pairLags(r) {
  if (!(Number.isFinite(r?.lag) && Number.isFinite(r?.syncMs) && r.syncMs >= 0)) return null;
  return { lags: [0, r.lag], text: `Synced by the two phones' clocks (to within about ${Math.max(1, Math.round(r.syncMs))} ms)` };
}

/** Each phone's gravity tilt, as calibrate() takes it ({ tiltDeg, rollDeg } or null). */
export const pairTilts = r => [r.main, r.helper].map(c => (Number.isFinite(c?.tiltDeg) && Number.isFinite(c?.rollDeg) ? { tiltDeg: c.tiltDeg, rollDeg: c.rollDeg } : null));
