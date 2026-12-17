"""OpenSim scaling + inverse kinematics with OpenCap's augmented-marker set-up (opencap-core commit e5d29f1):
LaiUhlrich2022.osim, LaiUhlrich2022_markers_augmenter.xml, Setup_scaling_LaiUhlrich2022.xml, Setup_IK.xml.
Same calls as server/body3d/body3d/ik.py, with the set-up files as parameters. Needs the conda `opensim` package."""
import os

import numpy as np

AUGMENTED = {"model": "LaiUhlrich2022.osim", "markers": "LaiUhlrich2022_markers_augmenter.xml",
             "scale": "Setup_scaling_LaiUhlrich2022.xml", "ik": "Setup_IK.xml"}


def write_trc(path, ts, markers):
    """markers: {name: (T, 3)} metres. OpenSim .trc."""
    names = list(markers)
    ts = np.asarray(ts, float)
    arr = np.stack([markers[n] for n in names], axis=1)
    rate = 1 / np.median(np.diff(ts)) if len(ts) > 1 else 30.0
    T, M = arr.shape[:2]
    lines = [f"PathFileType\t4\t(X/Y/Z)\t{os.path.basename(path)}",
             "DataRate\tCameraRate\tNumFrames\tNumMarkers\tUnits\tOrigDataRate\tOrigDataStartFrame\tOrigNumFrames",
             f"{rate:.4f}\t{rate:.4f}\t{T}\t{M}\tm\t{rate:.4f}\t1\t{T}",
             "Frame#\tTime\t" + "\t\t\t".join(names) + "\t\t",
             "\t\t" + "\t".join(f"X{i + 1}\tY{i + 1}\tZ{i + 1}" for i in range(M)), ""]
    for f in range(T):
        lines.append(f"{f + 1}\t{ts[f]:.5f}\t" + "\t".join(f"{v:.6f}" for v in arr[f].reshape(-1)))
    with open(path, "w") as fh:
        fh.write("\n".join(lines) + "\n")


_SINK = "/tmp/opensim-deep.log"


def _osim():
    import opensim

    if not getattr(_osim, "sink", False):
        opensim.Logger.addFileSink(_SINK)
        _osim.sink = True
    opensim.Logger.setLevelString("info")
    return opensim


def _fail(what):
    """Raise with the tail of OpenSim's own log, so a failure says why."""
    try:
        with open(_SINK, encoding="utf-8", errors="replace") as f:
            tail = "".join(f.readlines()[-25:])
    except OSError:
        tail = "(no OpenSim log)"
    raise RuntimeError(f"OpenSim {what} failed:\n{tail}")


def _local(out_dir, path):
    """OpenSim resolves every file in a setup relative to the setup file's own folder (even absolute paths, after a
    reload), so each file a setup names is linked into out_dir and referred to by its bare name."""
    name = os.path.basename(path)
    dst = os.path.join(out_dir, name)
    if os.path.abspath(path) != os.path.abspath(dst) and not os.path.exists(dst):
        os.symlink(os.path.abspath(path), dst)
    return name


def scale(setup_dir, trc, out_dir, height_m, mass_kg, t0, t1, files=AUGMENTED):
    osim = _osim()
    tool = osim.ScaleTool(os.path.join(setup_dir, files["scale"]))
    tool.setName("athlete")
    tool.setSubjectMass(float(mass_kg))
    tool.setSubjectHeight(float(height_m))
    gm = tool.getGenericModelMaker()
    gm.setModelFileName(_local(out_dir, os.path.join(setup_dir, files["model"])))
    gm.setMarkerSetFileName(_local(out_dir, os.path.join(setup_dir, files["markers"])))
    marker_file = _local(out_dir, trc)
    rng = osim.ArrayDouble()
    rng.set(0, float(t0))
    rng.set(1, float(t1))
    ms = tool.getModelScaler()
    ms.setApply(True)
    ms.setMarkerFileName(marker_file)
    ms.setTimeRange(rng)
    ms.setPreserveMassDist(True)
    ms.setOutputModelFileName("scaled.osim")
    mp = tool.getMarkerPlacer()
    mp.setApply(True)
    mp.setTimeRange(rng)
    mp.setMarkerFileName(marker_file)
    mp.setOutputModelFileName("scaled.osim")
    setup = os.path.join(out_dir, "scale_setup.xml")
    tool.printToXML(setup)
    if not osim.ScaleTool(setup).run():
        _fail("scaling")
    return os.path.join(out_dir, "scaled.osim")


def inverse_kinematics(setup_dir, model, trc, out_dir, t0, t1, files=AUGMENTED):
    osim = _osim()
    tool = osim.InverseKinematicsTool(os.path.join(setup_dir, files["ik"]))
    tool.setName("athlete")
    tool.set_model_file(_local(out_dir, model))
    tool.set_marker_file(_local(out_dir, trc))
    tool.set_time_range(0, float(t0))
    tool.set_time_range(1, float(t1))
    tool.set_output_motion_file("ik.mot")
    tool.set_results_directory(".")
    setup = os.path.join(out_dir, "ik_setup.xml")
    tool.printToXML(setup)
    cwd = os.getcwd()
    try:
        os.chdir(out_dir)  # the results directory "." and the output file are written relative to here
        ok = osim.InverseKinematicsTool(setup).run()
    finally:
        os.chdir(cwd)
    if not ok:
        _fail("inverse kinematics")
    return os.path.join(out_dir, "ik.mot")


def read_mot(path):
    """{'time': array, '<coordinate>': array (degrees)}; also reads mocap .mot files from the bench dataset."""
    with open(path) as fh:
        rows = fh.read().split("\n")
    start = next(i for i, r in enumerate(rows) if r.strip().lower() == "endheader") + 1
    head = [h.strip() for h in rows[start].split("\t")]
    data = np.array([[float(v) for v in r.split("\t")] for r in rows[start + 1:] if r.strip()])
    return {h: data[:, i] for i, h in enumerate(head)}
