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
