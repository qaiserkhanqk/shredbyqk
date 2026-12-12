"""A stand-in for the `opensim` package (conda only; not installable with pip on this Mac).

It records what the pipeline asks for and, for inverse kinematics, writes a real .mot file whose joint angles are
worked out geometrically from the .trc markers. So the tests exercise the real file round trip (TRC out, MOT in)
and the angle mapping, but NOT OpenSim's own fitting. That still has to be checked on the server (README).
"""
import json
import os

import numpy as np

calls = {}


class Logger:
    @staticmethod
    def setLevelString(s):
        calls["log"] = s


class ArrayDouble:
    def __init__(self):
        self.v = [0.0, 0.0]

    def set(self, i, x):
        self.v[i] = x


class _Bag:
    def __init__(self, store):
        self.store = store

    def __getattr__(self, name):
        if name.startswith("set"):
            return lambda v: self.store.__setitem__(name[3:], v.v if isinstance(v, ArrayDouble) else v)
        raise AttributeError(name)


class ScaleTool:
    def __init__(self, path):
        self.d = {"gm": {}, "ms": {}, "mp": {}}
        if os.path.exists(path) and path.endswith("scale_setup.xml"):
            with open(path) as fh:
                self.d = json.load(fh)
        else:
            calls["scale_generic_setup"] = path

    def setName(self, n): self.d["name"] = n
    def setSubjectMass(self, m): self.d["mass"] = m
    def setSubjectHeight(self, h): self.d["height"] = h
    def getGenericModelMaker(self): return _Bag(self.d["gm"])
    def getModelScaler(self): return _Bag(self.d["ms"])
    def getMarkerPlacer(self): return _Bag(self.d["mp"])
    def printToXML(self, p):
        with open(p, "w") as fh:
            json.dump(self.d, fh)

    def run(self):
        calls["scale"] = self.d
        with open(self.d["ms"]["OutputModelFileName"], "w") as fh:
            fh.write("<OpenSimDocument/>")
        return True


def _ang(a, b, c):
    u, w = a - b, c - b
    cos = (u * w).sum(-1) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(w, axis=-1))
    return np.degrees(np.arccos(np.clip(cos, -1, 1)))


def _vec(trunk, thigh):
    """Hip bend: 0 when the thigh points straight down the trunk line."""
    return 180 - _ang(trunk, np.zeros_like(trunk), thigh)


class InverseKinematicsTool:
    def __init__(self, path):
        self.d = {}
        if os.path.exists(path) and path.endswith("ik_setup.xml"):
            with open(path) as fh:
                self.d = json.load(fh)
        else:
            calls["ik_generic_setup"] = path

    def setName(self, n): self.d["name"] = n
    def set_model_file(self, m): self.d["model"] = m
    def set_marker_file(self, m): self.d["trc"] = m
    def set_time_range(self, i, t): self.d[f"t{i}"] = t
    def set_output_motion_file(self, m): self.d["mot"] = m
    def set_results_directory(self, d): self.d["dir"] = d
    def printToXML(self, p):
        with open(p, "w") as fh:
            json.dump(self.d, fh)

    def run(self):
        from body3d.markers import read_trc

        calls["ik"] = self.d
        assert os.path.exists(self.d["model"]), "IK must run on the scaled model"
        ts, names, M = read_trc(self.d["trc"])
        P = {n: M[:, i] for i, n in enumerate(names)}
        cols = {
            "time": ts,
            "knee_angle_r": 180 - _ang(P["RHip"], P["RKnee"], P["RAnkle"]),
            "knee_angle_l": 180 - _ang(P["LHip"], P["LKnee"], P["LAnkle"]),
            "hip_flexion_r": _vec(P["Neck"] - P["midHip"], P["RKnee"] - P["RHip"]),
            "hip_flexion_l": _vec(P["Neck"] - P["midHip"], P["LKnee"] - P["LHip"]),
            "elbow_flex_r": 180 - _ang(P["RShoulder"], P["RElbow"], P["RWrist"]),
            "elbow_flex_l": 180 - _ang(P["LShoulder"], P["LElbow"], P["LWrist"]),
            "hip_adduction_r": np.zeros_like(ts), "hip_adduction_l": np.zeros_like(ts),
            "lumbar_rotation": np.zeros_like(ts), "pelvis_rotation": np.zeros_like(ts),
        }
        with open(self.d["mot"], "w") as fh:
            fh.write(f"Coordinates\nversion=1\nnRows={len(ts)}\nnColumns={len(cols)}\ninDegrees=yes\nendheader\n")
            fh.write("\t".join(cols) + "\n")
            for i in range(len(ts)):
                fh.write("\t".join(f"{cols[k][i]:.6f}" for k in cols) + "\n")
        return True
