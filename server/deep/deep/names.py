"""Keypoint and marker names shared by both paths.

OpenCap's augmenter takes 15 + 7 OpenPose-style markers (utils.getOpenPoseMarkers_lowerExtremity2 and
getMarkers_upperExtremity_noPelvis2 in opencap-core, commit e5d29f1); midHip is its reference marker.
"""

# The 2D/3D keypoints we track per frame (COCO-WholeBody body + feet, plus derived Neck and midHip).
KP = ["Nose", "LShoulder", "RShoulder", "LElbow", "RElbow", "LWrist", "RWrist", "LHip", "RHip", "LKnee", "RKnee",
      "LAnkle", "RAnkle", "LBigToe", "LSmallToe", "LHeel", "RBigToe", "RSmallToe", "RHeel", "Neck", "midHip"]
KPI = {n: i for i, n in enumerate(KP)}

# COCO-WholeBody index of each tracked keypoint (Neck and midHip are averages, see wholebody_to_kp).
WHOLEBODY = {"Nose": 0, "LShoulder": 5, "RShoulder": 6, "LElbow": 7, "RElbow": 8, "LWrist": 9, "RWrist": 10,
             "LHip": 11, "RHip": 12, "LKnee": 13, "RKnee": 14, "LAnkle": 15, "RAnkle": 16,
             "LBigToe": 17, "LSmallToe": 18, "LHeel": 19, "RBigToe": 20, "RSmallToe": 21, "RHeel": 22}

# MHR70 (SAM 3D Body) index of each tracked keypoint; Neck is MHR70's own neck point.
MHR70 = {"Nose": 0, "LShoulder": 5, "RShoulder": 6, "LElbow": 7, "RElbow": 8, "LWrist": 62, "RWrist": 41,
         "LHip": 9, "RHip": 10, "LKnee": 11, "RKnee": 12, "LAnkle": 13, "RAnkle": 14, "LBigToe": 15,
         "LSmallToe": 16, "LHeel": 17, "RBigToe": 18, "RSmallToe": 19, "RHeel": 20, "Neck": 69}

AUG_LOWER_IN = ["Neck", "RShoulder", "LShoulder", "RHip", "LHip", "RKnee", "LKnee", "RAnkle", "LAnkle", "RHeel",
                "LHeel", "RSmallToe", "LSmallToe", "RBigToe", "LBigToe"]
AUG_LOWER_OUT = ["r.ASIS_study", "L.ASIS_study", "r.PSIS_study", "L.PSIS_study", "r_knee_study", "r_mknee_study",
                 "r_ankle_study", "r_mankle_study", "r_toe_study", "r_5meta_study", "r_calc_study", "L_knee_study",
                 "L_mknee_study", "L_ankle_study", "L_mankle_study", "L_toe_study", "L_calc_study", "L_5meta_study",
                 "r_shoulder_study", "L_shoulder_study", "C7_study", "r_thigh1_study", "r_thigh2_study",
                 "r_thigh3_study", "L_thigh1_study", "L_thigh2_study", "L_thigh3_study", "r_sh1_study", "r_sh2_study",
                 "r_sh3_study", "L_sh1_study", "L_sh2_study", "L_sh3_study", "RHJC_study", "LHJC_study"]
AUG_UPPER_IN = ["Neck", "RShoulder", "LShoulder", "RElbow", "LElbow", "RWrist", "LWrist"]
AUG_UPPER_OUT = ["r_lelbow_study", "r_melbow_study", "r_lwrist_study", "r_mwrist_study", "L_lelbow_study",
                 "L_melbow_study", "L_lwrist_study", "L_mwrist_study"]

# OpenSim coordinate (LaiUhlrich2022, degrees) -> the app's field name (same names as server/body3d and js/lab3d.js).
COORDS = {
    "kneeL": "knee_angle_l", "kneeR": "knee_angle_r", "hipL": "hip_flexion_l", "hipR": "hip_flexion_r",
    "elbowL": "elbow_flex_l", "elbowR": "elbow_flex_r", "separation": "lumbar_rotation", "pelvisRot": "pelvis_rotation",
    "hipAddL": "hip_adduction_l", "hipAddR": "hip_adduction_r", "hipRotL": "hip_rotation_l", "hipRotR": "hip_rotation_r",
    "ankleL": "ankle_angle_l", "ankleR": "ankle_angle_r",
}
# Which anatomical plane each field mostly lives in: decides how much each camera view can be trusted for it.
PLANE = {
    "kneeL": "sagittal", "kneeR": "sagittal", "hipL": "sagittal", "hipR": "sagittal", "elbowL": "sagittal",
    "elbowR": "sagittal", "ankleL": "sagittal", "ankleR": "sagittal", "trunkLean": "sagittal",
    "hipAddL": "frontal", "hipAddR": "frontal", "sideBend": "frontal",
    "hipRotL": "transverse", "hipRotR": "transverse", "separation": "transverse", "pelvisRot": "transverse",
}
FIELDS = list(PLANE)

# ---------- Optional keypoint front-ends (deep/frontends.py) ----------

# Sapiens2 pose (308 Goliath keypoints) uses the same indices as MHR70 for the points we track.
SAPIENS2 = dict(MHR70)

# SynthPose (OpenCapBench, VitPose backbone): 17 COCO keypoints + 35 anatomical markers, in this order.
SYNTHPOSE_NAMES = ["Nose", "L_Eye", "R_Eye", "L_Ear", "R_Ear", "L_Shoulder", "R_Shoulder", "L_Elbow", "R_Elbow",
                   "L_Wrist", "R_Wrist", "L_Hip", "R_Hip", "L_Knee", "R_Knee", "L_Ankle", "R_Ankle", "sternum",
                   "rshoulder", "lshoulder", "r_lelbow", "l_lelbow", "r_melbow", "l_melbow", "r_lwrist", "l_lwrist",
                   "r_mwrist", "l_mwrist", "r_ASIS", "l_ASIS", "r_PSIS", "l_PSIS", "r_knee", "l_knee", "r_mknee",
                   "l_mknee", "r_ankle", "l_ankle", "r_mankle", "l_mankle", "r_5meta", "l_5meta", "r_toe", "l_toe",
                   "r_big_toe", "l_big_toe", "l_calc", "r_calc", "C7", "L2", "T11", "T6"]
_SP = {n: i for i, n in enumerate(SYNTHPOSE_NAMES)}
# Its index for each tracked keypoint (feet from the anatomical markers: heel = calcaneus, small toe = 5th metatarsal).
SYNTHPOSE = {"Nose": 0, "LShoulder": 5, "RShoulder": 6, "LElbow": 7, "RElbow": 8, "LWrist": 9, "RWrist": 10,
             "LHip": 11, "RHip": 12, "LKnee": 13, "RKnee": 14, "LAnkle": 15, "RAnkle": 16,
             "LBigToe": _SP["l_big_toe"], "LSmallToe": _SP["l_5meta"], "LHeel": _SP["l_calc"],
             "RBigToe": _SP["r_big_toe"], "RSmallToe": _SP["r_5meta"], "RHeel": _SP["r_calc"]}
# Its anatomical markers that are the same landmarks as OpenCap's lab ("_study") markers: these are triangulated and
# used directly, in place of the augmenter's guess for that marker (the augmenter still fills in the rest).
SYNTHPOSE_STUDY = {
    "r.ASIS_study": "r_ASIS", "L.ASIS_study": "l_ASIS", "r.PSIS_study": "r_PSIS", "L.PSIS_study": "l_PSIS",
    "r_knee_study": "r_knee", "L_knee_study": "l_knee", "r_mknee_study": "r_mknee", "L_mknee_study": "l_mknee",
    "r_ankle_study": "r_ankle", "L_ankle_study": "l_ankle", "r_mankle_study": "r_mankle", "L_mankle_study": "l_mankle",
    "r_toe_study": "r_toe", "L_toe_study": "l_toe", "r_5meta_study": "r_5meta", "L_5meta_study": "l_5meta",
    "r_calc_study": "r_calc", "L_calc_study": "l_calc", "r_shoulder_study": "rshoulder",
    "L_shoulder_study": "lshoulder", "C7_study": "C7", "r_lelbow_study": "r_lelbow", "L_lelbow_study": "l_lelbow",
    "r_melbow_study": "r_melbow", "L_melbow_study": "l_melbow", "r_lwrist_study": "r_lwrist",
    "L_lwrist_study": "l_lwrist", "r_mwrist_study": "r_mwrist", "L_mwrist_study": "l_mwrist",
}
SYNTHPOSE_STUDY_IDX = {k: _SP[v] for k, v in SYNTHPOSE_STUDY.items()}
