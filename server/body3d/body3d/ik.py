"""OpenSim scaling + inverse kinematics, the way opencap-core runs them (utilsOpenSim.runScaleTool / runIKTool).

Needs the `opensim` Python package (conda: opensim-org/opensim) and the files fetched by fetch_assets.sh.
"""
import os

import numpy as np

MODEL = "LaiUhlrich2022.osim"
MARKER_SET = "LaiUhlrich2022_markers_openpose.xml"
SCALE_SETUP = "Setup_scaling_LaiUhlrich2022_openpose.xml"
IK_SETUP = "Setup_IK_openpose.xml"


def _osim():
    import opensim  # noqa: WPS433 (optional dependency, only on the server)

    opensim.Logger.setLevelString("error")  # OpenSim logs never contain video, but keep them quiet
    return opensim


def scale(setup_dir, trc, out_dir, height_m, mass_kg, t0, t1):
    osim = _osim()
    scaled = os.path.join(out_dir, "scaled.osim")
    tool = osim.ScaleTool(os.path.join(setup_dir, SCALE_SETUP))
    tool.setName("athlete")
    tool.setSubjectMass(float(mass_kg))
    tool.setSubjectHeight(float(height_m))
    gm = tool.getGenericModelMaker()
    gm.setModelFileName(os.path.join(setup_dir, MODEL))
    gm.setMarkerSetFileName(os.path.join(setup_dir, MARKER_SET))
    rng = osim.ArrayDouble()
    rng.set(0, float(t0))
    rng.set(1, float(t1))
    ms = tool.getModelScaler()
    ms.setApply(True)
    ms.setMarkerFileName(trc)
    ms.setTimeRange(rng)
    ms.setPreserveMassDist(True)
    ms.setOutputModelFileName(scaled)
    mp = tool.getMarkerPlacer()
    mp.setApply(True)
    mp.setTimeRange(rng)
    mp.setMarkerFileName(trc)
    mp.setOutputModelFileName(scaled)
    setup = os.path.join(out_dir, "scale_setup.xml")
    tool.printToXML(setup)
    if not osim.ScaleTool(setup).run():
        raise RuntimeError("OpenSim scaling failed")
    return scaled


def inverse_kinematics(setup_dir, model, trc, out_dir, t0, t1):
    osim = _osim()
    mot = os.path.join(out_dir, "ik.mot")
    tool = osim.InverseKinematicsTool(os.path.join(setup_dir, IK_SETUP))
    tool.setName("athlete")
    tool.set_model_file(model)
    tool.set_marker_file(trc)
    tool.set_time_range(0, float(t0))
    tool.set_time_range(1, float(t1))
    tool.set_output_motion_file(mot)
    tool.set_results_directory(out_dir)
    setup = os.path.join(out_dir, "ik_setup.xml")
    tool.printToXML(setup)
    if not osim.InverseKinematicsTool(setup).run():
        raise RuntimeError("OpenSim inverse kinematics failed")
    return mot


def read_mot(path):
    """{'time': array, '<coordinate>': array (degrees)}."""
    with open(path) as fh:
        rows = fh.read().split("\n")
    start = next(i for i, r in enumerate(rows) if r.strip().lower() == "endheader") + 1
    head = rows[start].split("\t")
    data = np.array([[float(v) for v in r.split("\t")] for r in rows[start + 1:] if r.strip()])
    return {h.strip(): data[:, i] for i, h in enumerate(head)}
