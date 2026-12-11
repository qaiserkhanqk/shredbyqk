"""OpenCap's marker augmenter (v0.3 LSTM, opencap-core commit e5d29f1, Apache-2.0).

It turns the 22 video keypoints into 43 lab-style markers (pelvis, knee, ankle, foot, thigh and shank clusters,
hip joint centres, elbows, wrists) that OpenSim's scaling and inverse kinematics need. This is a re-implementation
of opencap-core utilsAugmenter.augmentTRC that works on arrays instead of files (same maths, same model files).
Model files: <augmenter_dir>/LSTM/v0.3_lower|v0.3_upper/{model.json, weights.h5, mean.npy, std.npy, metadata.json}.
"""
import json
import os

import numpy as np

from .names import AUG_LOWER_IN, AUG_LOWER_OUT, AUG_UPPER_IN, AUG_UPPER_OUT

PARTS = (("v0.3_lower", AUG_LOWER_IN, AUG_LOWER_OUT), ("v0.3_upper", AUG_UPPER_IN, AUG_UPPER_OUT))


def features(markers, names, height_m, mass_kg, reference="midHip"):
    """The augmenter's input: markers minus the reference marker, divided by height, then height and mass."""
    ref = markers[reference]
    cols = [(markers[n] - ref) / height_m for n in names]
    T = len(ref)
    return np.concatenate(cols + [np.full((T, 1), height_m), np.full((T, 1), mass_kg)], axis=1)


def outputs_to_markers(out, names, height_m, ref):
    """Model output (T, 3M) -> {name: (T, 3)} in metres in the input frame."""
    return {n: out[:, 3 * i:3 * i + 3] * height_m + ref for i, n in enumerate(names)}


def augment(markers, height_m, mass_kg, augmenter_dir, predict=None):
    """markers: {name: (T, 3)} in metres, OpenSim axes (Y up). Returns the input markers plus the 43 augmented ones,
    shifted so the lowest augmented marker sits 1 cm above the floor (as opencap-core does).
    predict(model_dir, inputs (1, T, F)) -> (1, T, 3M) can be swapped in tests; default runs the Keras model."""
    if predict is None:
        predict = _keras_predict
    out = dict(markers)
    added = []
    for part, ins, outs in PARTS:
        d = os.path.join(augmenter_dir, "LSTM", part)
        with open(os.path.join(d, "metadata.json")) as fh:
            ref_name = json.load(fh)["reference_marker"]
        x = features(markers, ins, height_m, mass_kg, reference=ref_name)
        for f, op in (("mean.npy", np.subtract), ("std.npy", np.divide)):
            p = os.path.join(d, f)
            if os.path.isfile(p):
                x = op(x, np.load(p, allow_pickle=True))
        y = np.asarray(predict(d, x[None]))[0]
        new = outputs_to_markers(y, outs, height_m, markers[ref_name])
        out.update(new)
        added.extend(new.values())
    min_y = float(np.nanmin(np.stack(added)[..., 1]))
    for k in out:
        out[k] = out[k] - np.array([0.0, min_y - 0.01, 0.0])
    return out


_models = {}


def _keras_predict(model_dir, inputs):
    import tensorflow as tf  # server image only

    m = _models.get(model_dir)
    if m is None:
        with open(os.path.join(model_dir, "model.json")) as fh:
            m = tf.keras.models.model_from_json(fh.read())
        m.load_weights(os.path.join(model_dir, "weights.h5"))
        _models[model_dir] = m
    return m.predict(inputs, verbose=0)
