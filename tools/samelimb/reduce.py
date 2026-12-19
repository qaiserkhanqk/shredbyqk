"""Reduce one SAME-Limb trial .npz to a small JSON file for the Shred phone-on-limb comparison.

Keeps: raw (gravity-included) accelerometer at the thigh (RF) and shin (TA) sites, converted to m/s^2 and
averaged down to 100 Hz (about a phone's devicemotion rate); the mocap joint angles; and the left-leg markers
needed for shin and thigh tilt. Run with python -I; never loads pickles.
usage: python -I reduce.py in.npz out.json
"""
import json
import sys

import numpy as np

DIGIT_TO_MS2 = 19.14258 / 1000.0  # dataset card: g/digit x 19.14258 = mm/s^2
DOWN = 16  # 1600 Hz -> 100 Hz


def main(src, dst):
    d = np.load(src, allow_pickle=False)
    names = [str(n) for n in d['amg_channel_names']]
    amg = d['amg_raw_aligned'].astype(np.float64) * DIGIT_TO_MS2
    t = d['time_amg_s']
    n = (len(t) // DOWN) * DOWN
    keep = {}
    for site in ('RF', 'TA'):
        for s in (1, 2, 3, 4):
            idx = [names.index(f'{site}_S{s}_{ax}') for ax in 'XYZ']
            blk = amg[:n, idx].reshape(-1, DOWN, 3).mean(axis=1)
            keep[f'{site}{s}'] = np.round(blk, 4).tolist()
    ta = t[:n].reshape(-1, DOWN).mean(axis=1)
    mk = [str(m) for m in d['motion_marker_names']]
    markers = d['motion_markers_named']
    want = ['L.ASIS', 'L.Thigh', 'L.Knee', 'L.Shank', 'L.Ankle', 'L.Heel', 'L.Toe']
    out = {
        't_acc': np.round(ta, 4).tolist(),
        'acc': keep,
        't_mo': np.round(d['time_motion_s'], 4).tolist(),
        'angles': np.round(np.where(d['joint_angle_valid_mask'], d['joint_angles_deg'], np.nan), 3).tolist(),
        'angle_names': [str(a) for a in d['joint_angle_names']],
        'markers': {m: np.round(markers[:, mk.index(m), :], 2).tolist() for m in want},
    }
    with open(dst, 'w') as f:
        json.dump(out, f, allow_nan=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
