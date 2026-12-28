"""Shred "Deep analysis": lab-style joint-angle estimates from one or two phone videos.

Path A (two calibrated videos, OpenCap-style): Sapiens2 2D keypoints (HRNet only for offline comparison, never live) -> camera calibration -> triangulation ->
OpenCap marker augmenter (43 markers) -> OpenSim scaling + inverse kinematics.
Path B (one video): SAM 3D Body + MHR -> OpenSim (the existing server/body3d pipeline).
When both run, angles are combined per joint, weighted by reliability and the camera's view of each plane.

Coaching and screening grade estimates. Nothing here has been checked against a clinic's motion capture.
"""
ENGINE = {"name": "Deep analysis (server)", "version": "0.1.0"}
