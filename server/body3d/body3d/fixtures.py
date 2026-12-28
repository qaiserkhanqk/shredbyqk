"""A synthetic athlete with known angles, as SAM 3D Body would report it (MHR70, camera frame, metres).

Squat every 2.5 s: knee bend k = 0 -> 100 deg; shin leans forward 0.4k; trunk leans forward 0.35k.
So the truth is: knee = k, hip (thigh vs trunk) = 0.95k, trunk lean = 0.35k. Seen side-on from 3.5 m,
the athlete's right side towards the camera, facing the camera's right.
"""
import math

import numpy as np

from .model import MHR70, N_KP


def truth(t):
    k = 50 * (1 - math.cos(2 * math.pi * t / 2.5))
    return {"knee": k, "hip": 0.95 * k, "trunkLean": 0.35 * k}


def _pose(t):
    k = math.radians(truth(t)["knee"])
    a, lean = 0.4 * k, 0.35 * k
    shank, thigh, trunk = 0.43, 0.45, 0.50
    # 2D sagittal (forward, up); ankle on the ground at forward 0.
    ankle = np.array([0.0, 0.08])
    knee = ankle + shank * np.array([math.sin(a), math.cos(a)])
    hip = knee + thigh * np.array([-math.sin(k - a), math.cos(k - a)])
    neck = hip + trunk * np.array([math.sin(lean), math.cos(lean)])
    shoulder = neck + np.array([0.0, -0.05])
    elbow = shoulder + np.array([0.0, -0.28])
    wrist = elbow + np.array([0.26, 0.0])  # forearm forward: elbow bent 90
    heel, toe = ankle + np.array([-0.06, -0.07]), ankle + np.array([0.16, -0.08])
    nose = neck + np.array([0.08 * math.cos(lean) + 0.1 * math.sin(lean), 0.18])
    pts = {}

    def put(name, p2, lateral):  # lateral: + = athlete's left (away from the camera)
        fwd, up = p2
        pts[name] = np.array([fwd, -up + 1.0, 3.5 + lateral])  # camera: x right (= forward), y down, z away

    for side, s in (("left", 1), ("right", -1)):
        put(f"{side}_hip", hip, 0.09 * s)
        put(f"{side}_knee", knee, 0.10 * s)
        put(f"{side}_ankle", ankle, 0.10 * s)
        put(f"{side}_heel", heel, 0.10 * s)
        put(f"{side}_big_toe", toe, 0.08 * s)
        put(f"{side}_small_toe", toe + np.array([-0.02, 0]), 0.13 * s)
        put(f"{side}_shoulder", shoulder, 0.19 * s)
        put(f"{side}_acromion", shoulder + np.array([0, 0.02]), 0.20 * s)
        put(f"{side}_elbow", elbow, 0.22 * s)
        put(f"{side}_wrist", wrist, 0.22 * s)
    put("neck", neck, 0.0)
    put("nose", nose, 0.0)
    kp = np.zeros((N_KP, 3))
    for name, i in MHR70.items():
        kp[i] = pts[name]
    return kp


def squat_keypoints(seconds=10.0, hz=30.0, noise_m=0.0, seed=1):
    rng = np.random.default_rng(seed)
    ts = np.arange(0, seconds, 1 / hz)
    kps = np.stack([_pose(t) for t in ts])
    if noise_m:
        kps = kps + rng.normal(0, noise_m, kps.shape)
    return ts, kps
