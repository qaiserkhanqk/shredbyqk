"""Synthetic athletes and cameras for the tests (the squat fixture from server/body3d, with known angles)."""
import math

import numpy as np

from body3d.fixtures import squat_keypoints, truth  # noqa: F401  (re-exported)
from deep import geometry as G
from deep.pipeline import mhr_to_kp


def rot_y(deg):
    a = math.radians(deg)
    return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])


def body_cam1(seconds=7.5, hz=30, noise_m=0.0):
    """(ts, X (T, J, 3)) in camera 1's frame (x right, y down, z forward), side-on from 3.5 m."""
    ts, k70 = squat_keypoints(seconds=seconds, hz=hz, noise_m=noise_m)
    X = mhr_to_kp(k70)
    return ts, X


def two_cameras(X, angle_deg=60.0, w=1080, h=1920, px_noise=0.0, seed=0):
    """Camera 1 at the origin; camera 2 turned angle_deg round the athlete (about the body's centre).
    Returns (cams [(K, R, t)], obs [dict(ts?, kp, conf, w, h)])."""
    rng = np.random.default_rng(seed)
    K = G.intrinsics(w, h)
    centre = np.nanmean(X.reshape(-1, 3), 0)
    Ry = rot_y(angle_deg)
    R2 = Ry
    t2 = centre - Ry @ centre  # rotate the world about the centre: x2 = Ry (x - c) + c
    cams = [(K, np.eye(3), np.zeros(3)), (K, R2, t2)]
    obs = []
    for Kc, R, t in cams:
        uv, _ = G.project(Kc, R, t, X)
        uv = uv + rng.normal(0, px_noise, uv.shape) if px_noise else uv
        obs.append({"kp": uv, "conf": np.full(uv.shape[:2], 0.9), "w": w, "h": h})
    return cams, obs
