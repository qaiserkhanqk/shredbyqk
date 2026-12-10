"""Shred server 3D body analysis: one video -> SAM 3D Body -> OpenSim inverse kinematics -> joint angles.

Coaching and screening estimates only. Not validated against lab motion capture on Shred's own data yet.
"""
__version__ = "0.1.0"
ENGINE = {
    "name": "SAM 3D Body + OpenSim (server)",
    "pose": "Meta SAM 3D Body (sam-3d-body-dinov3)",
    "bodyModel": "Meta Momentum Human Rig (MHR)",
    "ik": "OpenSim 4.6 inverse kinematics, LaiUhlrich2022 full-body model (modified Rajagopal 2016)",
    "version": __version__,
}
