"""The whole analysis: frames -> one tracked person -> 3D keypoints -> smoothing -> markers -> OpenSim -> report."""
import os
import tempfile
import time

import numpy as np

from . import ENGINE, ik, markers, report
from .model import N_KP
from .smoothing import CUTOFF, fill_gaps, lowpass
from .tracking import OnePersonTracker


class Deadline(Exception):
    pass


def _check(deadline):
    if deadline and time.monotonic() > deadline:
        raise Deadline("The analysis took too long and was stopped. Try a shorter clip.")


def keypoints_from_frames(frames, model, progress=None, deadline=None):
    """frames: [(t, rgb)]. Returns ts, (T, 70, 3) with NaN where the athlete was lost."""
    tracker, ts, out = OnePersonTracker(), [], []
    for i, (t, rgb) in enumerate(frames):
        _check(deadline)
        box = tracker.update(model.detect(rgb))
        kp = model.infer(rgb, box) if box is not None else None
        ts.append(t)
        out.append(np.asarray(kp, float) if kp is not None else np.full((N_KP, 3), np.nan))
        if progress and i % 10 == 0:
            progress(0.1 + 0.6 * i / max(1, len(frames)))
    return np.asarray(ts), np.stack(out)


def analyse_keypoints(ts, kps_cam, *, setup_dir, preset="squat", height_m=1.75, mass_kg=70.0, pitch_deg=0.0,
                      bowl_arm="R", hz=30.0, progress=None, deadline=None, work_dir=None, segments=None):
    """Everything after the GPU model. Pure apart from OpenSim; this is what the tests run."""
    ts, kps, tracked = fill_gaps(ts, kps_cam)
    kps = lowpass(kps, hz, CUTOFF.get(preset, 8.0))
    kps_os = markers.to_opensim(markers.level(kps, pitch_deg))
    f = markers.leg_scale(kps_os, segments)
    if f:
        kps_os = kps_os * f  # LiDAR-measured legs: OpenSim scales the model from real lengths
    _check(deadline)
    with tempfile.TemporaryDirectory(dir=work_dir) as tmp:
        trc = os.path.join(tmp, "markers.trc")
        markers.write_trc(trc, ts, markers.marker_array(kps_os))
        t0, t1 = markers.standing_window(ts, kps_os)
        if progress:
            progress(0.75)
        scaled = ik.scale(setup_dir, trc, tmp, height_m, mass_kg, t0, t1)
        _check(deadline)
        if progress:
            progress(0.85)
        mot = ik.read_mot(ik.inverse_kinematics(setup_dir, scaled, trc, tmp, float(ts[0]), float(ts[-1])))
    S = report.series(ts, mot, kps_os)
    rep = report.build(S, preset=preset, bowl_arm=bowl_arm)
    return {
        "engine": ENGINE,
        "summary": rep,
        "series": report.public_series(S),
        "info": {"frames": int(len(ts)), "hz": round(float(hz), 2), "duration": round(float(ts[-1] - ts[0]), 2),
                 "trackedFraction": round(tracked, 3), "preset": preset,
                 "scaledFrom": "lidar" if f else "height", "legScale": round(float(f), 3) if f else None},
    }


def run(video_path, model, cfg, *, preset="squat", height_m=1.75, mass_kg=70.0, pitch_deg=0.0, bowl_arm="R",
        progress=None, deadline=None, on_frames_read=None, segments=None):
    from .video import read_frames

    clip = read_frames(video_path, hz=cfg.analysis_hz, max_seconds=cfg.max_video_seconds)
    if on_frames_read:
        on_frames_read()  # the video file is no longer needed: delete it now (retention 0)
    if progress:
        progress(0.1)
    ts, kps = keypoints_from_frames(clip.frames, model, progress=progress, deadline=deadline)
    del clip
    return analyse_keypoints(ts, kps, setup_dir=cfg.opensim_dir, preset=preset, height_m=height_m, mass_kg=mass_kg,
                             pitch_deg=pitch_deg, bowl_arm=bowl_arm, hz=cfg.analysis_hz, progress=progress,
                             deadline=deadline, work_dir=cfg.work_dir, segments=segments)
