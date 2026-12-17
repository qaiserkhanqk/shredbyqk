"""Fill short gaps, then a zero-lag low-pass filter (4th-order Butterworth run forwards and backwards)."""
import numpy as np


def fill_gaps(ts, kps, max_gap_s=0.5):
    """kps: (T, K, 3) with NaN rows where the athlete was lost. Linear fill of gaps up to max_gap_s.
    Returns (ts, kps, tracked_fraction). Raises ValueError when a gap is longer (athlete out of view)."""
    ts, kps = np.asarray(ts, float), np.array(kps, float)
    ok = ~np.isnan(kps).any(axis=(1, 2))
    if ok.sum() < 2:
        raise ValueError("No athlete found. The whole body should be in view the whole time.")
    frac = float(ok.mean())
    # Trim lost frames at the start and end.
    first, last = np.argmax(ok), len(ok) - 1 - np.argmax(ok[::-1])
    ts, kps, ok = ts[first:last + 1], kps[first:last + 1], ok[first:last + 1]
    bad = np.where(~ok)[0]
    if len(bad):
        runs = np.split(bad, np.where(np.diff(bad) > 1)[0] + 1)
        dt = np.median(np.diff(ts)) if len(ts) > 1 else 1 / 30
        if max(len(r) for r in runs) * dt > max_gap_s:
            raise ValueError("The athlete was out of view for too long. Keep the whole body in view the whole time.")
        for k in range(kps.shape[1]):
            for d in range(3):
                kps[~ok, k, d] = np.interp(ts[~ok], ts[ok], kps[ok, k, d])
    return ts, kps, frac


def lowpass(kps, hz, cutoff=6.0, order=4):
    from scipy.signal import butter, filtfilt

    if len(kps) < 3 * (order + 1) * 2:
        return kps
    b, a = butter(order, min(cutoff / (hz / 2), 0.99), btype="low")
    return filtfilt(b, a, kps, axis=0)


# Fast movements keep more detail; slow ones are smoothed more (cut-offs used for video-based kinematics).
CUTOFF = {"squat": 6.0, "other": 8.0, "sprint": 12.0, "kick": 12.0, "bowling": 12.0}
